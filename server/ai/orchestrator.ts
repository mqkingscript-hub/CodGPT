import type { AIMode, AppLanguage, ArchitectureInfo } from '../../src/types/codgpt';
import { buildContextInputParts, type HistoryTurnInput } from './contextManager';
import {
  getAdapterRegistry,
  resolveAdapter,
  type ModelStreamEvent,
} from './modelAdapter';
import { getPipelineForMode, PIPELINE_CONFIGS } from './pipelines';
import { buildSystemInstruction } from './promptManager';

export interface OrchestrateChatRequest {
  mode: AIMode;
  language: AppLanguage;
  messages: HistoryTurnInput[];
  enableWebSearch: boolean;
  adapterId?: string;
  workspaceFiles?: Array<{ path: string; language: string; content: string }>;
  signal?: AbortSignal;
}

export class CodGPTOrchestrator {
  streamChat(request: OrchestrateChatRequest): AsyncGenerator<ModelStreamEvent, void, void> {
    const adapter = resolveAdapter(request.adapterId);
    const pipeline = getPipelineForMode(request.mode);
    const systemInstruction = buildSystemInstruction(pipeline.mode, request.language);
    const inputParts = buildContextInputParts(request.messages, request.workspaceFiles);

    return adapter.streamGenerate({
      systemInstruction,
      inputParts,
      thinkingLevel: pipeline.thinkingLevel,
      enableWebSearch: request.enableWebSearch,
      signal: request.signal,
    });
  }

  getArchitectureInfo(activeAdapterId?: string): ArchitectureInfo {
    const registry = getAdapterRegistry();
    const active = resolveAdapter(activeAdapterId);

    return {
      activeAdapter: {
        id: active.id,
        name: active.name,
        provider: active.provider,
        model: active.modelName,
        configured: active.isConfigured(),
      },
      adapters: registry.map((adapter) => ({
        id: adapter.id,
        name: adapter.name,
        provider: adapter.provider,
        ready: adapter.isConfigured(),
        notes:
          adapter.id === 'gemini'
            ? 'Active server-side adapter via @google/genai Interactions API.'
            : 'Extension slot for a future independently trained CodGPT model (not connected).',
      })),
      storage: {
        current: 'Local guest browser storage (sessions, history, workspace files)',
        targetSchema: ['sessions', 'messages', 'attachments', 'project_files'],
        postgresReady: true,
      },
      pipelines: Object.values(PIPELINE_CONFIGS).map((p) => ({
        mode: p.mode,
        name: p.name,
        pipeline: p.pipeline,
        description: p.description,
      })),
    };
  }
}

export const orchestrator = new CodGPTOrchestrator();
