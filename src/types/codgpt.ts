export type AIMode = 'fast' | 'smart' | 'advanced' | 'debug';

export type AppLanguage = 'en' | 'km';

export type WorkspaceTab = 'editor' | 'preview' | 'files';

export interface SearchSource {
  url: string;
  title?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  kind: 'code' | 'image';
  mimeType: string;
  size: number;
  /** Text content for code/text files */
  textContent?: string;
  /** Base64 data (no data: prefix) for images */
  base64Data?: string;
  /** Data URL preview for rendering thumbnails in chat */
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AIMode;
  createdAt: number;
  attachments?: ChatAttachment[];
  sources?: SearchSource[];
  error?: string;
  isStreaming?: boolean;
  /** Optional thought summary emitted by Smart / Debug / Advanced reasoning */
  thoughtSummary?: string;
  modelName?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  mode: AIMode;
  language: AppLanguage;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface ProjectFile {
  id: string;
  path: string;
  language: string;
  content: string;
  updatedAt: number;
  source?: 'starter' | 'uploaded' | 'ai';
}

export interface ExtractedCodeBlock {
  language: string;
  filename: string | null;
  code: string;
}

export interface EditorDiagnostic {
  file: string;
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface UserSettings {
  language: AppLanguage;
  defaultMode: AIMode;
  webSearchEnabled: boolean;
  voiceRate: number;
  autoSyncCodeToEditor: boolean;
  adapterId: 'gemini' | 'custom-unconfigured';
}

export interface ArchitectureInfo {
  activeAdapter: {
    id: string;
    name: string;
    provider: string;
    model: string;
    configured: boolean;
  };
  adapters: Array<{
    id: string;
    name: string;
    provider: string;
    ready: boolean;
    notes: string;
  }>;
  storage: {
    current: string;
    targetSchema: string[];
    postgresReady: boolean;
  };
  pipelines: Array<{
    mode: AIMode;
    name: string;
    pipeline: string;
    description: string;
  }>;
}
