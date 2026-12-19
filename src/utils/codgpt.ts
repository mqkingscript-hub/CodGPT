import type {
  ChatSession,
  EditorDiagnostic,
  ExtractedCodeBlock,
  ProjectFile,
} from '../types/codgpt';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;

const ALLOWED_CODE_EXTENSIONS = new Set([
  'py', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx',
  'html', 'htm', 'css', 'scss', 'json', 'md', 'txt',
  'sql', 'yml', 'yaml', 'toml', 'xml', 'csv', 'sh', 'env',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export function sanitizeFilename(rawName: string): string {
  const normalized = rawName.replace(/\\/g, '/').trim();
  const segments = normalized
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..')
    .map((seg) => seg.replace(/[^a-zA-Z0-9._-]/g, '_'));
  if (segments.length === 0) {
    return 'untitled.txt';
  }
  return segments.join('/').slice(0, 120);
}

export function getExtension(filename: string): string {
  const base = filename.split('/').pop() ?? filename;
  const idx = base.lastIndexOf('.');
  if (idx <= 0 || idx === base.length - 1) return '';
  return base.slice(idx + 1).toLowerCase();
}

export function detectLanguageFromFilename(filename: string): string {
  const ext = getExtension(filename);
  switch (ext) {
    case 'py':
      return 'python';
    case 'js':
    case 'mjs':
    case 'cjs':
    case 'jsx':
      return 'javascript';
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
    case 'scss':
      return 'css';
    case 'json':
      return 'json';
    case 'md':
      return 'markdown';
    case 'sql':
      return 'sql';
    case 'yml':
    case 'yaml':
      return 'yaml';
    case 'xml':
      return 'xml';
    case 'sh':
      return 'shell';
    default:
      return 'plaintext';
  }
}

export function extensionForLanguage(language: string): string {
  const norm = language.toLowerCase().trim();
  if (norm === 'python' || norm === 'py') return 'py';
  if (norm === 'javascript' || norm === 'js' || norm === 'jsx') return 'js';
  if (norm === 'typescript' || norm === 'ts' || norm === 'tsx') return 'ts';
  if (norm === 'html' || norm === 'htm') return 'html';
  if (norm === 'css' || norm === 'scss') return 'css';
  if (norm === 'json') return 'json';
  if (norm === 'markdown' || norm === 'md') return 'md';
  if (norm === 'sql') return 'sql';
  if (norm === 'bash' || norm === 'sh' || norm === 'shell') return 'sh';
  return 'txt';
}

export function validateUploadFile(meta: {
  name: string;
  size: number;
  type: string;
}): { ok: true; kind: 'code' | 'image'; safeName: string } | { ok: false; error: string } {
  const safeName = sanitizeFilename(meta.name);
  if (meta.size <= 0) {
    return { ok: false, error: `"${safeName}" is empty.` };
  }
  if (meta.size > MAX_FILE_SIZE_BYTES) {
    return { ok: false, error: `"${safeName}" exceeds the 5 MB file size limit.` };
  }
  if (ALLOWED_IMAGE_MIMES.has(meta.type)) {
    return { ok: true, kind: 'image', safeName };
  }
  const ext = getExtension(safeName);
  if (ALLOWED_CODE_EXTENSIONS.has(ext) || meta.type.startsWith('text/')) {
    return { ok: true, kind: 'code', safeName };
  }
  return {
    ok: false,
    error: `Unsupported file type for "${safeName}". Upload code files (.py, .js, .ts, .html, .css, .json, .md, .txt) or images (.png, .jpg, .webp, .gif).`,
  };
}

/**
 * Extracts fenced markdown code blocks.
 * Supports optional filename headers such as:
 *   ```html:index.html
 *   ```python app/main.py
 *   ```js filename=script.js
 */
export function extractCodeBlocks(markdown: string): ExtractedCodeBlock[] {
  const blocks: ExtractedCodeBlock[] = [];
  const regex = /```([^\n`]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(markdown)) !== null) {
    const info = match[1].trim();
    const code = match[2];
    if (!code.trim()) continue;

    let language = 'plaintext';
    let filename: string | null = null;

    if (info.length > 0) {
      const colonIdx = info.indexOf(':');
      if (colonIdx > 0) {
        const maybeLang = info.slice(0, colonIdx).trim();
        const maybePath = info.slice(colonIdx + 1).trim();
        if (maybeLang) language = maybeLang.toLowerCase();
        if (maybePath && /[./]/.test(maybePath)) {
          filename = sanitizeFilename(maybePath);
        }
      } else {
        const tokens = info.split(/\s+/);
        language = tokens[0].toLowerCase();
        const rest = tokens.slice(1).join(' ');
        const eqMatch = rest.match(/filename=([^\s]+)/i) ?? rest.match(/title=["']?([^"'\s]+)["']?/i);
        if (eqMatch) {
          filename = sanitizeFilename(eqMatch[1]);
        } else if (tokens[1] && /[./]/.test(tokens[1])) {
          filename = sanitizeFilename(tokens[1]);
        }
      }
    }

    if (filename && language === 'plaintext') {
      language = detectLanguageFromFilename(filename);
    }

    blocks.push({ language, filename, code: code.replace(/\n$/, '') });
  }

  return blocks;
}

/**
 * Combines workspace HTML, CSS, and JS files into a self-contained document
 * rendered inside a sandboxed iframe (`sandbox="allow-scripts"`).
 */
export function buildPreviewHtml(files: ProjectFile[]): string {
  const htmlFile =
    files.find((f) => f.path.toLowerCase() === 'index.html') ??
    files.find((f) => f.language === 'html' || getExtension(f.path) === 'html');

  const cssFiles = files.filter((f) => f.language === 'css' || getExtension(f.path) === 'css');
  const jsFiles = files.filter(
    (f) => f.language === 'javascript' || ['js', 'mjs'].includes(getExtension(f.path))
  );

  const combinedCss = cssFiles.map((f) => `/* ${f.path} */\n${f.content}`).join('\n\n');
  const combinedJs = jsFiles
    .map((f) => `// ${f.path}\n${f.content.replace(/<\/script/gi, '<\\/script')}`)
    .join('\n\n');

  const errorCaptureScript = `
<script>
window.addEventListener('error', function(e) {
  parent.postMessage({ type: 'codgpt-preview-error', message: String(e.message || 'Runtime error'), line: Number(e.lineno || 1) }, '*');
});
window.addEventListener('unhandledrejection', function(e) {
  parent.postMessage({ type: 'codgpt-preview-error', message: String((e.reason && e.reason.message) || e.reason || 'Unhandled promise rejection'), line: 1 }, '*');
});
</script>`;

  if (!htmlFile) {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { background: #0c0c10; color: #e4e4e7; font-family: system-ui, sans-serif; padding: 24px; margin: 0; }
  ${combinedCss}
</style>
</head>
<body>
  <p style="color:#a1a1aa;font-size:14px;">Create or open an <strong>index.html</strong> file to preview your web app here.</p>
  ${errorCaptureScript}
  ${combinedJs ? `<script>${combinedJs}</script>` : ''}
</body>
</html>`;
  }

  let doc = htmlFile.content;

  // Strip local stylesheet/script link tags that match inlined workspace files so preview stays self-contained
  for (const cssFile of cssFiles) {
    const escaped = cssFile.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const baseEscaped = (cssFile.path.split('/').pop() ?? cssFile.path).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    doc = doc.replace(new RegExp(`<link[^>]*href=["']\\.?/?(?:${escaped}|${baseEscaped})["'][^>]*>`, 'gi'), '');
  }
  for (const jsFile of jsFiles) {
    const escaped = jsFile.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const baseEscaped = (jsFile.path.split('/').pop() ?? jsFile.path).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    doc = doc.replace(new RegExp(`<script[^>]*src=["']\\.?/?(?:${escaped}|${baseEscaped})["'][^>]*>\\s*</script>`, 'gi'), '');
  }

  const styleBlock = combinedCss ? `<style>\n${combinedCss}\n</style>` : '';
  const scriptBlock = combinedJs ? `<script>\ntry {\n${combinedJs}\n} catch (err) {\n  parent.postMessage({ type: 'codgpt-preview-error', message: String(err && err.message || err), line: 1 }, '*');\n}\n</script>` : '';

  if (/<\/head>/i.test(doc)) {
    doc = doc.replace(/<\/head>/i, `${styleBlock}\n${errorCaptureScript}\n</head>`);
  } else {
    doc = `${styleBlock}\n${errorCaptureScript}\n${doc}`;
  }

  if (/<\/body>/i.test(doc)) {
    doc = doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`);
  } else {
    doc = `${doc}\n${scriptBlock}`;
  }

  return doc;
}

/**
 * Lightweight deterministic validator for instant diagnostics inside the editor
 * (JSON parse errors, unbalanced brackets/braces in JS/CSS/Python).
 */
export function validateCodeSyntaxQuick(filename: string, content: string): EditorDiagnostic[] {
  const diagnostics: EditorDiagnostic[] = [];
  const lang = detectLanguageFromFilename(filename);

  if (lang === 'json' && content.trim().length > 0) {
    try {
      JSON.parse(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      diagnostics.push({ file: filename, line: 1, message: msg, severity: 'error' });
    }
    return diagnostics;
  }

  if (['javascript', 'typescript', 'css', 'python'].includes(lang)) {
    const stack: Array<{ char: string; line: number }> = [];
    const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
    const closing = new Set([')', ']', '}']);
    let line = 1;
    let inString: string | null = null;
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < content.length; i++) {
      const ch = content[i];
      const next = content[i + 1];

      if (ch === '\n') {
        line++;
        inLineComment = false;
        continue;
      }
      if (inLineComment) continue;

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }

      if (inString) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inString) {
          inString = null;
        }
        continue;
      }

      if (lang === 'python' && ch === '#') {
        inLineComment = true;
        continue;
      }
      if (lang !== 'python' && ch === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (lang !== 'python' && ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }

      if (ch === '"' || ch === "'" || (lang !== 'python' && ch === '`')) {
        inString = ch;
        continue;
      }

      if (ch in pairs) {
        stack.push({ char: ch, line });
      } else if (closing.has(ch)) {
        const last = stack.pop();
        if (!last || pairs[last.char] !== ch) {
          diagnostics.push({
            file: filename,
            line,
            message: `Unmatched closing "${ch}"`,
            severity: 'error',
          });
          if (diagnostics.length >= 5) return diagnostics;
        }
      }
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      diagnostics.push({
        file: filename,
        line: unclosed.line,
        message: `Unclosed "${unclosed.char}"`,
        severity: 'error',
      });
    }
  }

  return diagnostics;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatConversationAsMarkdown(session: ChatSession): string {
  const header = [
    `# ${session.title}`,
    ``,
    `Mode: ${session.mode.toUpperCase()} | Language: ${session.language === 'km' ? 'Khmer' : 'English'} | Exported: ${new Date().toISOString()}`,
    ``,
    `---`,
    ``,
  ];

  const body = session.messages.map((msg) => {
    const roleLabel = msg.role === 'user' ? 'User' : `CodGPT (${msg.mode.toUpperCase()})`;
    const ts = new Date(msg.createdAt).toLocaleString();
    const parts = [`### ${roleLabel} · ${ts}`, '', msg.content];
    if (msg.sources && msg.sources.length > 0) {
      parts.push('', '**Sources:**', ...msg.sources.map((s) => `- [${s.title || s.url}](${s.url})`));
    }
    return parts.join('\n');
  });

  return [...header, ...body].join('\n\n');
}

export function buildTitleFromPrompt(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New Chat';
  return clean.length > 48 ? `${clean.slice(0, 45).trim()}...` : clean;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
