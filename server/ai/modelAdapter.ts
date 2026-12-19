import { GoogleGenAI } from '@google/genai';
import type { SearchSource } from '../../src/types/codgpt';

export type ModelInputPart =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string };

export interface ModelStreamRequest {
  systemInstruction: string;
  inputParts: ModelInputPart[];
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  enableWebSearch: boolean;
  signal?: AbortSignal;
}

export type ModelStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'thought'; delta: string }
  | { type: 'sources'; sources: SearchSource[] }
  | { type: 'meta'; model: string; adapter: string };

/**
 * Provider-agnostic interface for CodGPT AI backends.
 * Implement this interface to plug in a future independently trained
 * CodGPT model without changing the orchestrator, pipelines, or UI.
 */
export interface ModelAdapter {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly modelName: string;
  isConfigured(): boolean;
  streamGenerate(request: ModelStreamRequest): AsyncGenerator<ModelStreamEvent, void, void>;
}

let sharedGeminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!sharedGeminiClient) {
    sharedGeminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedGeminiClient;
}

/**
 * Production Gemini Interactions API adapter (server-side only).
 */
export class GeminiInteractionsAdapter implements ModelAdapter {
  readonly id = 'gemini';
  readonly name = 'Gemini Interactions Engine';
  readonly provider = 'Google GenAI';
  readonly modelName = 'gemini-helium';

  isConfigured(): boolean {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  }

  async *streamGenerate(request: ModelStreamRequest): AsyncGenerator<ModelStreamEvent, void, void> {
    if (!this.isConfigured()) {
      throw new Error(
        'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI responses.'
      );
    }

    const ai = getGeminiClient();
    const tools = request.enableWebSearch ? [{ type: 'google_search' as const }] : undefined;

    const input =
      request.inputParts.length === 1 && request.inputParts[0].type === 'text'
        ? request.inputParts[0].text
        : request.inputParts;

    yield { type: 'meta', model: this.modelName, adapter: this.name };

    const stream = await ai.interactions.create({
      model: this.modelName,
      input,
      system_instruction: request.systemInstruction,
      generation_config: {
        thinking_level: request.thinkingLevel,
      },
      tools,
      stream: true,
      store: false,
    });

    const sourcesByUrl = new Map<string, SearchSource>();

    for await (const event of stream) {
      if (request.signal?.aborted) {
        break;
      }

      if (event.event_type === 'step.delta') {
        const delta = event.delta as {
          type?: string;
          text?: string;
          summary?: Array<{ type?: string; text?: string }>;
          annotations?: Array<{ type?: string; url?: string; title?: string }>;
        };

        if (delta.type === 'text' && delta.text) {
          yield { type: 'text', delta: delta.text };
        } else if (delta.type === 'thought_summary') {
          if (delta.text) {
            yield { type: 'thought', delta: delta.text };
          } else if (Array.isArray(delta.summary)) {
            const summaryText = delta.summary
              .filter((c) => c.type === 'text' && c.text)
              .map((c) => c.text)
              .join('');
            if (summaryText) {
              yield { type: 'thought', delta: summaryText };
            }
          }
        }

        if (Array.isArray(delta.annotations)) {
          for (const ann of delta.annotations) {
            if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
              sourcesByUrl.set(ann.url, { url: ann.url, title: ann.title });
            }
          }
        }
      } else if (event.event_type === 'step.stop') {
        const step = (event as { step?: { type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> } }).step;
        if (step?.type === 'model_output' && Array.isArray(step.content)) {
          for (const block of step.content) {
            if (block.type === 'text' && Array.isArray(block.annotations)) {
              for (const ann of block.annotations) {
                if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
                  sourcesByUrl.set(ann.url, { url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      } else if (event.event_type === 'interaction.completed') {
        const completed = (event as {
          interaction?: {
            steps?: Array<{
              type?: string;
              content?: Array<{
                type?: string;
                annotations?: Array<{ type?: string; url?: string; title?: string }>;
              }>;
            }>;
          };
        }).interaction;

        for (const step of completed?.steps ?? []) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            for (const block of step.content) {
              if (block.type === 'text' && Array.isArray(block.annotations)) {
                for (const ann of block.annotations) {
                  if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
                    sourcesByUrl.set(ann.url, { url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }
      }
    }

    if (sourcesByUrl.size > 0) {
      yield { type: 'sources', sources: Array.from(sourcesByUrl.values()) };
    }
  }
}

/**
 * Placeholder adapter interface for a future independently trained CodGPT model.
 * Deliberately refuses to generate fake responses so the system stays honest.
 */
export class CustomLocalModelAdapter implements ModelAdapter {
  readonly id = 'custom-unconfigured';
  readonly name = 'Custom CodGPT Model (Slot)';
  readonly provider = 'Custom Inference Endpoint';
  readonly modelName = 'untrained-custom-slot';

  isConfigured(): boolean {
    return false;
  }

  async *streamGenerate(): AsyncGenerator<ModelStreamEvent, void, void> {
    throw new Error(
      'Custom CodGPT model adapter is not connected to a trained inference server yet. Implement streamGenerate() in server/ai/modelAdapter.ts or switch back to the Gemini Interactions Engine in Settings.'
    );
  }
}

export function getAdapterRegistry(): ModelAdapter[] {
  return [new GeminiInteractionsAdapter(), new CustomLocalModelAdapter()];
}

export function resolveAdapter(adapterId?: string): ModelAdapter {
  const registry = getAdapterRegistry();
  return registry.find((a) => a.id === adapterId) ?? registry[0];
}
