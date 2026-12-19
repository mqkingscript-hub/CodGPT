import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { orchestrator } from './server/ai/orchestrator';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BASE64_LEN = Math.ceil((5 * 1024 * 1024 * 4) / 3) + 64;

const attachmentSchema = z.object({
  name: z.string().min(1).max(160),
  kind: z.enum(['code', 'image']),
  mimeType: z.string().min(1).max(120),
  textContent: z.string().max(120000).optional(),
  base64Data: z.string().max(MAX_IMAGE_BASE64_LEN).optional(),
});

const chatRequestSchema = z.object({
  mode: z.enum(['fast', 'smart', 'advanced', 'debug']).default('smart'),
  language: z.enum(['en', 'km']).default('en'),
  enableWebSearch: z.boolean().default(false),
  adapterId: z.enum(['gemini', 'custom-unconfigured']).default('gemini'),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(60000),
        attachments: z.array(attachmentSchema).max(5).optional(),
      })
    )
    .min(1)
    .max(40),
  workspaceFiles: z
    .array(
      z.object({
        path: z.string().min(1).max(160),
        language: z.string().min(1).max(40),
        content: z.string().max(40000),
      })
    )
    .max(8)
    .optional(),
});

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error.';
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    return {
      status: 403,
      message: 'API key rejected or missing permission. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again, or check your key quota in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: rawMessage };
  }
  if (rawMessage.includes('Custom CodGPT model adapter')) {
    return { status: 503, message: rawMessage };
  }
  return { status: 500, message: rawMessage };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(express.json({ limit: '15mb' }));

  // Basic security headers compatible with AI Studio iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'CodGPT API',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    });
  });

  app.get('/api/architecture', (req: Request, res: Response) => {
    const adapterId = typeof req.query.adapterId === 'string' ? req.query.adapterId : undefined;
    res.json(orchestrator.getArchitectureInfo(adapterId));
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid chat request payload.',
        details: parsed.error.issues.slice(0, 3).map((i) => i.message),
      });
      return;
    }

    const payload = parsed.data;

    // Extra validation on image MIME types & non-empty latest user prompt
    for (const msg of payload.messages) {
      for (const att of msg.attachments ?? []) {
        if (att.kind === 'image' && !ALLOWED_IMAGE_MIMES.has(att.mimeType)) {
          res.status(400).json({ error: `Unsupported image type: ${att.mimeType}` });
          return;
        }
      }
    }

    const latest = payload.messages[payload.messages.length - 1];
    if (latest.role !== 'user' || (!latest.content.trim() && !(latest.attachments && latest.attachments.length > 0))) {
      res.status(400).json({ error: 'The latest message must be a non-empty user request.' });
      return;
    }

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const stream = orchestrator.streamChat({
        mode: payload.mode,
        language: payload.language,
        messages: payload.messages,
        enableWebSearch: payload.enableWebSearch,
        adapterId: payload.adapterId,
        workspaceFiles: payload.workspaceFiles,
        signal: controller.signal,
      });

      for await (const chunk of stream) {
        if (controller.signal.aborted) break;
        if (chunk.type === 'text') {
          sendEvent('delta', { text: chunk.delta });
        } else if (chunk.type === 'thought') {
          sendEvent('thought', { text: chunk.delta });
        } else if (chunk.type === 'sources') {
          sendEvent('sources', { sources: chunk.sources });
        } else if (chunk.type === 'meta') {
          sendEvent('meta', { model: chunk.model, adapter: chunk.adapter });
        }
      }

      sendEvent('done', { ok: true });
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      sendEvent('error', { message: formatted.message, status: formatted.status });
      res.end();
    }
  });

  // Catch-all for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Vite 8 still attempts a WebSocket connection on port 24678 inside /@vite/client
    // in middleware mode; short-circuit the WS transport so no WebSocket or
    // SendBeforeConnectError fires in Cloud Run previews.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'await wsTransport.connect(handlers);',
            'return; /* CodGPT: HMR WebSocket disabled in server middleware mode */'
          )
          .replace('wsTransport.send(data);', 'return;');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CodGPT server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CodGPT server:', err);
  process.exit(1);
});
