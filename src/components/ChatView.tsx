import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileCode2,
  Globe,
  Mic,
  MicOff,
  Paperclip,
  RefreshCw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type {
  AIMode,
  AppLanguage,
  ChatAttachment,
  ChatMessage,
} from '../types/codgpt';
import { formatBytes } from '../utils/codgpt';
import { AI_MODES, UI_TEXT } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { CodeBlock } from './CodeBlock';

interface ChatViewProps {
  messages: ChatMessage[];
  mode: AIMode;
  language: AppLanguage;
  webSearchEnabled: boolean;
  isGenerating: boolean;
  speakingMessageId: string | null;
  pendingAttachments: ChatAttachment[];
  uploadError: string | null;
  voiceSupported: boolean;
  isListening: boolean;
  composerText: string;
  onComposerChange: (val: string) => void;
  onModeChange: (mode: AIMode) => void;
  onToggleWebSearch: () => void;
  onSend: (overrideText?: string, overrideMode?: AIMode) => void;
  onStop: () => void;
  onRegenerate: () => void;
  onAttachFiles: (files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
  onToggleVoiceInput: () => void;
  onToggleSpeak: (msg: ChatMessage) => void;
  onOpenInEditor: (code: string, lang: string, filename?: string | null) => void;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ChatView({
  messages,
  mode,
  language,
  webSearchEnabled,
  isGenerating,
  speakingMessageId,
  pendingAttachments,
  uploadError,
  voiceSupported,
  isListening,
  composerText,
  onComposerChange,
  onModeChange,
  onToggleWebSearch,
  onSend,
  onStop,
  onRegenerate,
  onAttachFiles,
  onRemoveAttachment,
  onToggleVoiceInput,
  onToggleSpeak,
  onOpenInEditor,
}: ChatViewProps) {
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, messages[messages.length - 1]?.content]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 180)}px`;
  }, [composerText]);

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && (composerText.trim() || pendingAttachments.length > 0)) {
        onSend();
      }
    }
  };

  const activeModeMeta = AI_MODES.find((m) => m.id === mode) ?? AI_MODES[1];
  const starters = UI_TEXT.starterPrompts[language];
  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return i;
    }
    return -1;
  })();

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#060608]">
      {/* Scrollable conversation area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center py-6 text-center animate-codgpt-rise">
              <BrandLogo size="lg" showText={false} />
              <h1
                className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                {UI_TEXT.welcomeTitle[language]}
              </h1>
              <p className="mt-2.5 max-w-lg text-sm sm:text-[15px] leading-relaxed text-zinc-400">
                {UI_TEXT.welcomeSubtitle[language]}
              </p>

              {/* Mode overview / quick starter grid */}
              <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 text-left">
                {starters.map((item) => {
                  const meta = AI_MODES.find((m) => m.id === item.mode)!;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => onSend(item.prompt, item.mode)}
                      className="group rounded-xl border border-[#1f1f28] bg-[#0d0d12] p-4 hover:border-red-800/70 hover:bg-[#130d0f] transition-colors text-left"
                    >
                      <div className="text-xs font-medium text-red-400">
                        {meta.label[language]} · {meta.shortDesc[language]}
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-zinc-100 group-hover:text-white">
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400 line-clamp-2">
                        {item.prompt}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const modeLabel = AI_MODES.find((m) => m.id === msg.mode)?.label[language] ?? msg.mode;
                const thoughtOpen = expandedThoughts[msg.id] ?? false;

                return (
                  <article
                    key={msg.id}
                    className={`animate-codgpt-rise ${isUser ? 'flex justify-end' : 'flex justify-start'}`}
                  >
                    {isUser ? (
                      <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl rounded-tr-sm border border-red-900/50 bg-[#1a0d10] px-4 py-3 text-sm sm:text-[15px] leading-relaxed text-zinc-100">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2.5 flex flex-wrap gap-2">
                            {msg.attachments.map((att) =>
                              att.kind === 'image' && att.previewUrl ? (
                                <img
                                  key={att.id}
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="h-24 w-24 rounded-lg border border-red-900/40 object-cover"
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/40 bg-[#11080a] px-2.5 py-1.5 text-xs text-zinc-200"
                                >
                                  <FileCode2 className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                                  <span className="max-w-[160px] truncate">{att.name}</span>
                                  <span className="text-zinc-500 tabular-nums">{formatBytes(att.size)}</span>
                                </div>
                              )
                            )}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                        <div className="mt-1.5 text-right text-[11px] text-zinc-500 tabular-nums">
                          {modeLabel} · {timeStr}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full max-w-full">
                        <div className="mb-1.5 flex items-center gap-2 text-xs text-zinc-400">
                          <span className="font-semibold text-white">CodGPT</span>
                          <span aria-hidden="true">·</span>
                          <span>{modeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{timeStr}</span>
                          {msg.isStreaming && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5 text-red-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-codgpt-pulse" />
                                Streaming
                              </span>
                            </>
                          )}
                        </div>

                        {msg.thoughtSummary && (
                          <div className="mb-2.5 rounded-lg border border-[#1f1f29] bg-[#0c0c12]">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedThoughts((prev) => ({
                                  ...prev,
                                  [msg.id]: !thoughtOpen,
                                }))
                              }
                              className="flex w-full items-center justify-between px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
                            >
                              <span>{UI_TEXT.thinking[language]}</span>
                              {thoughtOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                            {thoughtOpen && (
                              <div className="border-t border-[#1c1c26] px-3 py-2 text-xs leading-relaxed text-zinc-400 whitespace-pre-wrap">
                                {msg.thoughtSummary}
                              </div>
                            )}
                          </div>
                        )}

                        {msg.error ? (
                          <div className="rounded-xl border border-red-800/70 bg-red-950/30 px-4 py-3 text-sm text-red-200">
                            {msg.error}
                          </div>
                        ) : (
                          <div className="codgpt-prose">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                a({ href, children }) {
                                  const safe = href && isSafeHttpUrl(href) ? href : undefined;
                                  if (!safe) return <span>{children}</span>;
                                  return (
                                    <a href={safe} target="_blank" rel="noopener noreferrer">
                                      {children}
                                    </a>
                                  );
                                },
                                pre({ children }) {
                                  return <>{children}</>;
                                },
                                code({ className, children }) {
                                  const raw = String(children).replace(/\n$/, '');
                                  const match = /language-([^\s]+)/.exec(className || '');
                                  const isBlock = Boolean(match) || raw.includes('\n');

                                  if (!isBlock) {
                                    return (
                                      <code className="rounded bg-[#1a1214] px-1.5 py-0.5 font-mono text-[0.86em] text-red-200">
                                        {children}
                                      </code>
                                    );
                                  }

                                  const info = match ? match[1] : 'plaintext';
                                  const colonIdx = info.indexOf(':');
                                  const lang = colonIdx > 0 ? info.slice(0, colonIdx) : info;
                                  const fname = colonIdx > 0 ? info.slice(colonIdx + 1) : null;

                                  return (
                                    <CodeBlock
                                      code={raw}
                                      language={lang}
                                      filename={fname}
                                      appLanguage={language}
                                      onOpenInEditor={onOpenInEditor}
                                    />
                                  );
                                },
                              }}
                            >
                              {msg.content || (msg.isStreaming ? '' : ' ')}
                            </ReactMarkdown>
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-3 border-t border-[#1c1c25] pt-2.5">
                            <p className="text-xs font-medium text-zinc-400 mb-1.5">
                              {UI_TEXT.sources[language]}
                            </p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              {msg.sources
                                .filter((s) => isSafeHttpUrl(s.url))
                                .map((source) => (
                                  <a
                                    key={source.url}
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 underline underline-offset-2"
                                  >
                                    <span className="max-w-[240px] truncate">
                                      {source.title || source.url}
                                    </span>
                                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                ))}
                            </div>
                          </div>
                        )}

                        {!msg.isStreaming && msg.content && (
                          <div className="mt-2.5 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-[#14141b] hover:text-white transition-colors"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                                  <span className="text-red-300">{UI_TEXT.copied[language]}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{UI_TEXT.copy[language]}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleSpeak(msg)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-[#14141b] hover:text-white transition-colors"
                            >
                              {speakingMessageId === msg.id ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                                  <span className="text-red-300">{UI_TEXT.stopSpeaking[language]}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{UI_TEXT.readAloud[language]}</span>
                                </>
                              )}
                            </button>

                            {idx === lastAssistantIdx && (
                              <button
                                type="button"
                                onClick={onRegenerate}
                                disabled={isGenerating}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-[#14141b] hover:text-white disabled:opacity-40 transition-colors"
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{UI_TEXT.regenerate[language]}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Composer */}
      <div className="border-t border-[#181820] bg-[#08080c] px-4 pt-3 pb-4 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {/* Mode selector segmented row */}
          <div className="mb-2.5 flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
            <div
              className="inline-flex items-center gap-1 rounded-lg bg-[#101016] p-1 border border-[#1f1f28]"
              role="group"
              aria-label="AI Mode"
            >
              {AI_MODES.map((m) => {
                const active = m.id === mode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onModeChange(m.id)}
                    title={m.shortDesc[language]}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-red-700 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {m.label[language]}
                  </button>
                );
              })}
            </div>
            <span className="hidden sm:inline text-xs text-zinc-500 truncate">
              {activeModeMeta.hint[language]}
            </span>
          </div>

          {uploadError && (
            <div className="mb-2 rounded-lg border border-red-800/70 bg-red-950/30 px-3 py-1.5 text-xs text-red-200">
              {uploadError}
            </div>
          )}

          {pendingAttachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2a2a35] bg-[#121218] px-2.5 py-1.5 text-xs text-zinc-200"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-5 w-5 rounded object-cover"
                    />
                  ) : (
                    <FileCode2 className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  )}
                  <span className="max-w-[140px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                    className="text-zinc-500 hover:text-red-400 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input container */}
          <div className="rounded-2xl border border-[#24242f] bg-[#101016] focus-within:border-red-700/80 transition-colors">
            <textarea
              ref={textareaRef}
              value={composerText}
              onChange={(e) => onComposerChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={UI_TEXT.placeholder[language]}
              rows={1}
              aria-label={UI_TEXT.placeholder[language]}
              className="w-full resize-none bg-transparent px-4 pt-3 pb-2 text-sm sm:text-[15px] text-white placeholder:text-zinc-500 focus:outline-none max-h-[180px]"
            />

            <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept=".py,.js,.mjs,.jsx,.ts,.tsx,.html,.htm,.css,.scss,.json,.md,.txt,.sql,.yml,.yaml,.csv,.sh,image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    onAttachFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-[#1a1a23] hover:text-white transition-colors whitespace-nowrap shrink-0"
                  title={UI_TEXT.upload[language]}
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{UI_TEXT.upload[language]}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleWebSearch}
                  aria-pressed={webSearchEnabled}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    webSearchEnabled
                      ? 'bg-red-950/60 text-red-200 border border-red-800/70'
                      : 'text-zinc-400 border border-transparent hover:bg-[#1a1a23] hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{UI_TEXT.webSearch[language]}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleVoiceInput}
                  disabled={!voiceSupported}
                  aria-pressed={isListening}
                  title={voiceSupported ? UI_TEXT.voiceInput[language] : 'Speech input not supported in this browser'}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-35 ${
                    isListening
                      ? 'bg-red-700 text-white'
                      : 'text-zinc-400 hover:bg-[#1a1a23] hover:text-white'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {isListening ? UI_TEXT.listening[language] : UI_TEXT.voiceInput[language]}
                  </span>
                </button>
              </div>

              <div className="shrink-0">
                {isGenerating ? (
                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 transition-colors whitespace-nowrap"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{UI_TEXT.stop[language]}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSend()}
                    disabled={!composerText.trim() && pendingAttachments.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600 disabled:opacity-35 disabled:hover:bg-red-700 transition-colors whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{UI_TEXT.send[language]}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
