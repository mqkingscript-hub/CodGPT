import {
  Download,
  Menu,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Settings,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from './components/BrandLogo';
import { ChatView } from './components/ChatView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { WorkspacePanel } from './components/WorkspacePanel';
import type {
  AIMode,
  AppLanguage,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  ProjectFile,
  SearchSource,
  UserSettings,
  WorkspaceTab,
} from './types/codgpt';
import {
  MAX_ATTACHMENTS_PER_MESSAGE,
  buildTitleFromPrompt,
  detectLanguageFromFilename,
  extensionForLanguage,
  extractCodeBlocks,
  formatConversationAsMarkdown,
  makeId,
  sanitizeFilename,
  validateUploadFile,
} from './utils/codgpt';
import { AI_MODES, UI_TEXT } from './utils/i18n';
import { STARTER_PROJECT_FILES } from './utils/starterFiles';

const STORAGE_SESSIONS = 'codgpt_v1_sessions';
const STORAGE_FILES = 'codgpt_v1_files';
const STORAGE_SETTINGS = 'codgpt_v1_settings';
const STORAGE_ACTIVE_SESSION = 'codgpt_v1_active_session';

const DEFAULT_SETTINGS: UserSettings = {
  language: 'en',
  defaultMode: 'smart',
  webSearchEnabled: false,
  voiceRate: 1.0,
  autoSyncCodeToEditor: true,
  adapterId: 'gemini',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [settings, setSettings] = useState<UserSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<UserSettings>>(STORAGE_SETTINGS, {}),
  }));
  const [sessions, setSessions] = useState<ChatSession[]>(() =>
    loadJson<ChatSession[]>(STORAGE_SESSIONS, [])
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const saved = localStorage.getItem(STORAGE_ACTIVE_SESSION);
    return saved || null;
  });
  const [files, setFiles] = useState<ProjectFile[]>(() => {
    const saved = loadJson<ProjectFile[]>(STORAGE_FILES, []);
    return saved.length > 0 ? saved : STARTER_PROJECT_FILES;
  });
  const [activeFileId, setActiveFileId] = useState<string>(
    () => files[0]?.id ?? STARTER_PROJECT_FILES[0].id
  );

  const [mode, setMode] = useState<AIMode>(settings.defaultMode);
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('editor');
  const [mobileView, setMobileView] = useState<'chat' | 'workspace'>('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [composerText, setComposerText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const voiceSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Persist guest data safely
  useEffect(() => {
    try {
      // Strip large base64 images before writing to localStorage to stay under quota
      const compact = sessions.slice(0, 40).map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({
          ...m,
          isStreaming: false,
          attachments: m.attachments?.map((a) =>
            a.kind === 'image' ? { ...a, base64Data: undefined } : a
          ),
        })),
      }));
      localStorage.setItem(STORAGE_SESSIONS, JSON.stringify(compact));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FILES, JSON.stringify(files));
    } catch {
      // Ignore
    }
  }, [files]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(STORAGE_ACTIVE_SESSION, activeSessionId);
    } else {
      localStorage.removeItem(STORAGE_ACTIVE_SESSION);
    }
  }, [activeSessionId]);

  // Cancel any ongoing speech on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.defaultMode) {
      setMode(patch.defaultMode);
    }
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setActiveSessionId(null);
    setComposerText('');
    setPendingAttachments([]);
    setUploadError(null);
    setMobileView('chat');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
    }
  };

  const upsertProjectFile = useCallback(
    (rawPath: string, content: string, languageHint?: string, source: ProjectFile['source'] = 'ai') => {
      const safePath = sanitizeFilename(rawPath);
      const lang = languageHint && languageHint !== 'plaintext'
        ? languageHint
        : detectLanguageFromFilename(safePath);

      let targetId = '';
      setFiles((prev) => {
        const existing = prev.find((f) => f.path.toLowerCase() === safePath.toLowerCase());
        if (existing) {
          targetId = existing.id;
          return prev.map((f) =>
            f.id === existing.id
              ? { ...f, content, language: lang, source, updatedAt: Date.now() }
              : f
          );
        }
        const created: ProjectFile = {
          id: makeId('file'),
          path: safePath,
          language: lang,
          content,
          source,
          updatedAt: Date.now(),
        };
        targetId = created.id;
        return [...prev, created];
      });
      return targetId;
    },
    []
  );

  const handleOpenInEditor = (code: string, lang: string, filename?: string | null) => {
    const ext = extensionForLanguage(lang);
    const targetName = filename ? sanitizeFilename(filename) : `snippet.${ext}`;
    const existing = files.find((f) => f.path.toLowerCase() === targetName.toLowerCase());
    if (existing) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === existing.id ? { ...f, content: code, updatedAt: Date.now() } : f
        )
      );
      setActiveFileId(existing.id);
    } else {
      const created: ProjectFile = {
        id: makeId('file'),
        path: targetName,
        language: detectLanguageFromFilename(targetName),
        content: code,
        source: 'ai',
        updatedAt: Date.now(),
      };
      setFiles((prev) => [...prev, created]);
      setActiveFileId(created.id);
    }
    setWorkspaceOpen(true);
    setWorkspaceTab('editor');
    setMobileView('workspace');
  };

  const handleAttachFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const remaining = MAX_ATTACHMENTS_PER_MESSAGE - pendingAttachments.length;
    if (remaining <= 0) {
      setUploadError(`Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message.`);
      return;
    }

    const incoming = Array.from(fileList).slice(0, remaining);
    const added: ChatAttachment[] = [];

    for (const file of incoming) {
      const check = validateUploadFile({ name: file.name, size: file.size, type: file.type });
      if (!check.ok) {
        setUploadError(check.error);
        continue;
      }

      try {
        if (check.kind === 'image') {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Failed to read image'));
            reader.readAsDataURL(file);
          });
          const commaIdx = dataUrl.indexOf(',');
          const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
          added.push({
            id: makeId('att'),
            name: check.safeName,
            kind: 'image',
            mimeType: file.type || 'image/png',
            size: file.size,
            base64Data,
            previewUrl: dataUrl,
          });
        } else {
          const textContent = await file.text();
          added.push({
            id: makeId('att'),
            name: check.safeName,
            kind: 'code',
            mimeType: file.type || 'text/plain',
            size: file.size,
            textContent,
          });
        }
      } catch {
        setUploadError(`Could not read "${check.safeName}".`);
      }
    }

    if (added.length > 0) {
      setPendingAttachments((prev) => [...prev, ...added]);
    }
  };

  const handleUploadProjectFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileUploadError(null);

    let lastCreatedId = '';
    for (const file of Array.from(fileList)) {
      const check = validateUploadFile({ name: file.name, size: file.size, type: file.type });
      if (!check.ok) {
        setFileUploadError(check.error);
        continue;
      }
      if (check.kind !== 'code') {
        setFileUploadError(`"${check.safeName}" is an image. Attach images in the Chat composer to analyze them.`);
        continue;
      }
      try {
        const text = await file.text();
        const existing = files.find((f) => f.path.toLowerCase() === check.safeName.toLowerCase());
        if (existing) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === existing.id
                ? { ...f, content: text, source: 'uploaded', updatedAt: Date.now() }
                : f
            )
          );
          lastCreatedId = existing.id;
        } else {
          const created: ProjectFile = {
            id: makeId('file'),
            path: check.safeName,
            language: detectLanguageFromFilename(check.safeName),
            content: text,
            source: 'uploaded',
            updatedAt: Date.now(),
          };
          setFiles((prev) => [...prev, created]);
          lastCreatedId = created.id;
        }
      } catch {
        setFileUploadError(`Could not read "${check.safeName}".`);
      }
    }

    if (lastCreatedId) {
      setActiveFileId(lastCreatedId);
      setWorkspaceTab('editor');
    }
  };

  const streamAssistantTurn = async (
    targetSessionId: string,
    historyForApi: ChatMessage[],
    turnMode: AIMode
  ) => {
    const assistantMsgId = makeId('msg');
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      sessionId: targetSessionId,
      role: 'assistant',
      content: '',
      mode: turnMode,
      createdAt: Date.now(),
      isStreaming: true,
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? { ...s, updatedAt: Date.now(), messages: [...s.messages, placeholder] }
          : s
      )
    );

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);

    let fullText = '';
    let fullThought = '';
    let collectedSources: SearchSource[] = [];
    let modelName = '';
    let errorText: string | undefined;

    try {
      const apiMessages = historyForApi.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          kind: a.kind,
          mimeType: a.mimeType,
          textContent: a.textContent,
          base64Data: a.base64Data,
        })),
      }));

      const workspaceContext =
        turnMode === 'debug' || turnMode === 'advanced'
          ? files.slice(0, 5).map((f) => ({
              path: f.path,
              language: f.language,
              content: f.content,
            }))
          : undefined;

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: turnMode,
          language: settings.language,
          enableWebSearch: settings.webSearchEnabled,
          adapterId: settings.adapterId,
          messages: apiMessages,
          workspaceFiles: workspaceContext,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errPayload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || `Server error (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const chunk of parts) {
          const lines = chunk.split('\n');
          let eventName = 'message';
          let dataRaw = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
          }
          if (!dataRaw) continue;

          try {
            const data = JSON.parse(dataRaw) as Record<string, unknown>;
            if (eventName === 'delta' && typeof data.text === 'string') {
              fullText += data.text;
            } else if (eventName === 'thought' && typeof data.text === 'string') {
              fullThought += data.text;
            } else if (eventName === 'sources' && Array.isArray(data.sources)) {
              collectedSources = data.sources as SearchSource[];
            } else if (eventName === 'meta' && typeof data.model === 'string') {
              modelName = data.model;
            } else if (eventName === 'error' && typeof data.message === 'string') {
              errorText = data.message;
            }
          } catch {
            // Skip malformed SSE frame
          }

          setSessions((prev) =>
            prev.map((s) =>
              s.id === targetSessionId
                ? {
                    ...s,
                    updatedAt: Date.now(),
                    messages: s.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: fullText,
                            thoughtSummary: fullThought || undefined,
                            sources: collectedSources.length > 0 ? collectedSources : undefined,
                            modelName: modelName || undefined,
                            error: errorText,
                          }
                        : m
                    ),
                  }
                : s
            )
          );
        }
      }
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') {
        if (!fullText) {
          fullText = 'Generation stopped.';
        }
      } else {
        errorText = err instanceof Error ? err.message : 'Unable to reach CodGPT backend.';
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);

      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content: fullText,
                        thoughtSummary: fullThought || undefined,
                        sources: collectedSources.length > 0 ? collectedSources : undefined,
                        modelName: modelName || undefined,
                        error: errorText,
                        isStreaming: false,
                      }
                    : m
                ),
              }
            : s
        )
      );

      // Auto-sync named multi-file code blocks into the editor & file system
      if (!errorText && fullText && settings.autoSyncCodeToEditor) {
        const blocks = extractCodeBlocks(fullText);
        const namedBlocks = blocks.filter((b) => Boolean(b.filename));
        if (namedBlocks.length > 0) {
          let lastId = '';
          let hasHtml = false;
          for (const block of namedBlocks) {
            if (block.filename) {
              if (block.filename.toLowerCase().endsWith('.html')) hasHtml = true;
              const id = upsertProjectFile(block.filename, block.code, block.language, 'ai');
              if (id) lastId = id;
            }
          }
          if (lastId) setActiveFileId(lastId);
          if (hasHtml && turnMode === 'advanced') {
            setWorkspaceOpen(true);
            setWorkspaceTab('preview');
          }
        }
      }
    }
  };

  const handleSend = (overrideText?: string, overrideMode?: AIMode) => {
    if (isGenerating) return;
    const text = (overrideText ?? composerText).trim();
    const turnMode = overrideMode ?? mode;
    const attachments = overrideText ? [] : [...pendingAttachments];

    if (!text && attachments.length === 0) return;

    if (overrideMode) {
      setMode(overrideMode);
    }

    let sessionId = activeSessionId;
    const userMsg: ChatMessage = {
      id: makeId('msg'),
      sessionId: sessionId ?? 'pending',
      role: 'user',
      content: text || 'Please analyze the attached file(s).',
      mode: turnMode,
      createdAt: Date.now(),
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    let nextHistory: ChatMessage[] = [];

    if (!sessionId || !sessions.some((s) => s.id === sessionId)) {
      sessionId = makeId('chat');
      userMsg.sessionId = sessionId;
      const newSession: ChatSession = {
        id: sessionId,
        title: buildTitleFromPrompt(userMsg.content),
        mode: turnMode,
        language: settings.language,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [userMsg],
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(sessionId);
      nextHistory = [userMsg];
    } else {
      const existing = sessions.find((s) => s.id === sessionId)!;
      nextHistory = [...existing.messages, userMsg];
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, mode: turnMode, updatedAt: Date.now(), messages: nextHistory }
            : s
        )
      );
    }

    if (!overrideText) {
      setComposerText('');
      setPendingAttachments([]);
      setUploadError(null);
    }

    void streamAssistantTurn(sessionId, nextHistory, turnMode);
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleRegenerate = () => {
    if (!activeSession || isGenerating) return;
    const msgs = [...activeSession.messages];
    if (msgs.length === 0) return;

    if (msgs[msgs.length - 1].role === 'assistant') {
      msgs.pop();
    }
    if (msgs.length === 0) return;

    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, messages: msgs } : s))
    );
    void streamAssistantTurn(activeSession.id, msgs, mode);
  };

  const handleToggleVoiceInput = () => {
    if (!voiceSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const w = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = settings.language === 'km' ? 'km-KH' : 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript?.trim();
      if (transcript) {
        setComposerText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    if (speakingMessageId === msg.id) {
      synth.cancel();
      setSpeakingMessageId(null);
      return;
    }

    synth.cancel();
    // Strip markdown code fences so speech reads cleanly
    const plain = msg.content.replace(/```[\s\S]*?```/g, ' Code block omitted. ').replace(/[#*`]/g, '');
    const utterance = new SpeechSynthesisUtterance(plain.slice(0, 2500));
    utterance.rate = settings.voiceRate;
    utterance.lang = settings.language === 'km' ? 'km-KH' : 'en-US';
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(msg.id);
    synth.speak(utterance);
  };

  const handleCreateFile = (rawName: string) => {
    const safePath = sanitizeFilename(rawName);
    const created: ProjectFile = {
      id: makeId('file'),
      path: safePath,
      language: detectLanguageFromFilename(safePath),
      content: `// ${safePath}\n`,
      source: 'uploaded',
      updatedAt: Date.now(),
    };
    setFiles((prev) => {
      if (prev.some((f) => f.path.toLowerCase() === safePath.toLowerCase())) {
        return prev;
      }
      return [...prev, created];
    });
    setActiveFileId(created.id);
    setWorkspaceTab('editor');
  };

  const handleDeleteFile = (id: string) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (activeFileId === id && next.length > 0) {
        setActiveFileId(next[0].id);
      }
      return next;
    });
  };

  const handleAskAiToDebug = (file: ProjectFile, errorSummary: string) => {
    setMobileView('chat');
    const prompt = `Debug \`${file.path}\`:\n${errorSummary}\n\n\`\`\`${file.language}:${file.path}\n${file.content}\n\`\`\``;
    handleSend(prompt, 'debug');
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportActiveMarkdown = () => {
    if (!activeSession) return;
    triggerDownload(
      `${sanitizeFilename(activeSession.title)}.md`,
      formatConversationAsMarkdown(activeSession),
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportAllJson = () => {
    triggerDownload(
      'codgpt-chat-history.json',
      JSON.stringify({ exportedAt: new Date().toISOString(), sessions }, null, 2),
      'application/json'
    );
  };

  const handleClearAllChats = () => {
    setSessions([]);
    setActiveSessionId(null);
  };

  const lang: AppLanguage = settings.language;
  const activeModeLabel = AI_MODES.find((m) => m.id === mode)?.label[lang] ?? mode;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#060608] text-zinc-100">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        language={lang}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          const s = sessions.find((item) => item.id === id);
          if (s) setMode(s.mode);
          setMobileView('chat');
        }}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleLanguage={(next) => handleUpdateSettings({ language: next })}
      />

      <div className="flex flex-1 min-w-0 flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#1d1d26] bg-[#0a0a0e] px-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open chat history sidebar"
              className="lg:hidden rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-900 hover:text-white transition-colors shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="lg:hidden shrink-0">
              <BrandLogo size="sm" />
            </div>

            <div className="hidden lg:flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-white truncate max-w-[320px]">
                {activeSession ? activeSession.title : UI_TEXT.newChat[lang]}
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-400 whitespace-nowrap shrink-0">
                {activeModeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile view toggle between Chat & Workspace */}
            <div
              className="inline-flex md:hidden items-center rounded-lg bg-[#121218] p-0.5 border border-[#22222c]"
              role="group"
              aria-label="Mobile view"
            >
              <button
                type="button"
                onClick={() => setMobileView('chat')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${
                  mobileView === 'chat' ? 'bg-red-700 text-white' : 'text-zinc-400'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{UI_TEXT.chat[lang]}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('workspace')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${
                  mobileView === 'workspace' ? 'bg-red-700 text-white' : 'text-zinc-400'
                }`}
              >
                <span>{UI_TEXT.editor[lang]}</span>
              </button>
            </div>

            {activeSession && (
              <button
                type="button"
                onClick={handleExportActiveMarkdown}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#17171f] hover:text-white transition-colors whitespace-nowrap shrink-0"
                title="Export conversation as Markdown"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{UI_TEXT.exportChat[lang]}</span>
              </button>
            )}

            <PWAInstallButton language={lang} compact />

            <button
              type="button"
              onClick={() => setWorkspaceOpen((v) => !v)}
              aria-label={workspaceOpen ? 'Hide code workspace' : 'Show code workspace'}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#262632] bg-[#121218] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-red-800/70 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {workspaceOpen ? (
                <PanelRightClose className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
              )}
              <span>{UI_TEXT.workspace[lang]}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#17171f] hover:text-white transition-colors shrink-0"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Main Split Area */}
        <main className="flex flex-1 min-h-0 overflow-hidden">
          <div
            className={`${
              mobileView === 'chat' ? 'flex' : 'hidden'
            } md:flex flex-1 min-w-0 flex-col h-full`}
          >
            <ChatView
              messages={activeSession?.messages ?? []}
              mode={mode}
              language={lang}
              webSearchEnabled={settings.webSearchEnabled}
              isGenerating={isGenerating}
              speakingMessageId={speakingMessageId}
              pendingAttachments={pendingAttachments}
              uploadError={uploadError}
              voiceSupported={voiceSupported}
              isListening={isListening}
              composerText={composerText}
              onComposerChange={setComposerText}
              onModeChange={setMode}
              onToggleWebSearch={() =>
                handleUpdateSettings({ webSearchEnabled: !settings.webSearchEnabled })
              }
              onSend={handleSend}
              onStop={handleStop}
              onRegenerate={handleRegenerate}
              onAttachFiles={handleAttachFiles}
              onRemoveAttachment={(id) =>
                setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
              }
              onToggleVoiceInput={handleToggleVoiceInput}
              onToggleSpeak={handleToggleSpeak}
              onOpenInEditor={handleOpenInEditor}
            />
          </div>

          <div
            className={`${
              mobileView === 'workspace'
                ? 'flex w-full'
                : workspaceOpen
                  ? 'hidden md:flex md:w-[46%] lg:w-[48%] xl:w-[46%]'
                  : 'hidden'
            } h-full min-w-0 shrink-0 flex-col`}
          >
            <WorkspacePanel
              files={files}
              activeFileId={activeFileId}
              activeTab={workspaceTab}
              language={lang}
              onTabChange={setWorkspaceTab}
              onSelectFile={setActiveFileId}
              onUpdateFileContent={(id, content) =>
                setFiles((prev) =>
                  prev.map((f) => (f.id === id ? { ...f, content, updatedAt: Date.now() } : f))
                )
              }
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              onUploadProjectFiles={handleUploadProjectFiles}
              onAskAiToDebug={handleAskAiToDebug}
              onClosePanel={() => {
                setWorkspaceOpen(false);
                setMobileView('chat');
              }}
              fileUploadError={fileUploadError}
            />
          </div>
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        sessionCount={sessions.length}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onExportAllJson={handleExportAllJson}
        onExportActiveMarkdown={handleExportActiveMarkdown}
        onClearAllChats={handleClearAllChats}
      />

      <OfflineIndicator language={lang} />
    </div>
  );
}
