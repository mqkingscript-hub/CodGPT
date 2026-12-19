import { Download, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AIMode,
  AppLanguage,
  ArchitectureInfo,
  UserSettings,
} from '../types/codgpt';
import { AI_MODES, UI_TEXT } from '../utils/i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings;
  sessionCount: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onExportAllJson: () => void;
  onExportActiveMarkdown: () => void;
  onClearAllChats: () => void;
}

export function SettingsModal({
  open,
  settings,
  sessionCount,
  onClose,
  onUpdateSettings,
  onExportAllJson,
  onExportActiveMarkdown,
  onClearAllChats,
}: SettingsModalProps) {
  const [arch, setArch] = useState<ArchitectureInfo | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmClear(false);
    let cancelled = false;
    fetch(`/api/architecture?adapterId=${encodeURIComponent(settings.adapterId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ArchitectureInfo | null) => {
        if (!cancelled && data) setArch(data);
      })
      .catch(() => {
        // Ignore network fetch error in settings info panel
      });
    return () => {
      cancelled = true;
    };
  }, [open, settings.adapterId]);

  if (!open) return null;

  const lang = settings.language;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codgpt-settings-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[#252530] bg-[#0c0c11] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#1d1d27] bg-[#0c0c11] px-6 py-4">
          <h2
            id="codgpt-settings-title"
            className="text-lg font-semibold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {UI_TEXT.settings[lang]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Preferences */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-white">Preferences</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Language</span>
                <select
                  value={settings.language}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
                  className="w-full rounded-lg border border-[#262632] bg-[#13131b] px-3 py-2 text-sm text-white focus:border-red-700 focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="km">Khmer (ភាសាខ្មែរ)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Default AI Mode</span>
                <select
                  value={settings.defaultMode}
                  onChange={(e) => onUpdateSettings({ defaultMode: e.target.value as AIMode })}
                  className="w-full rounded-lg border border-[#262632] bg-[#13131b] px-3 py-2 text-sm text-white focus:border-red-700 focus:outline-none"
                >
                  {AI_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label[lang]} — {m.shortDesc[lang]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm text-zinc-200">Auto-sync generated project files to Editor</span>
                  <span className="block text-xs text-zinc-500">
                    Automatically adds named code blocks (such as html:index.html) into workspace tabs.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoSyncCodeToEditor}
                  onChange={(e) => onUpdateSettings({ autoSyncCodeToEditor: e.target.checked })}
                  className="h-4 w-4 accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm text-zinc-200">Web Search grounding</span>
                  <span className="block text-xs text-zinc-500">
                    Enables live web search citations for up-to-date docs and API references.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.webSearchEnabled}
                  onChange={(e) => onUpdateSettings({ webSearchEnabled: e.target.checked })}
                  className="h-4 w-4 accent-red-600"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-300">AI Voice Output Speed</span>
                  <span className="text-zinc-400 font-mono tabular-nums">{settings.voiceRate.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  value={settings.voiceRate}
                  onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
                  className="w-full accent-red-600"
                />
              </label>
            </div>
          </section>

          <hr className="border-[#1e1e28]" />

          {/* AI Engine & Model Adapter Architecture */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-white">AI Engine & Model Adapter</h3>
            <p className="text-xs leading-relaxed text-zinc-400">
              CodGPT uses a modular orchestration layer (<code className="text-red-300 font-mono">server/ai/</code>)
              with a pluggable <code className="text-red-300 font-mono">ModelAdapter</code> interface so a future
              independently trained CodGPT model can be connected cleanly. The custom slot is not pretrained or mocked.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-400">Active Adapter</span>
              <select
                value={settings.adapterId}
                onChange={(e) =>
                  onUpdateSettings({
                    adapterId: e.target.value as 'gemini' | 'custom-unconfigured',
                  })
                }
                className="w-full rounded-lg border border-[#262632] bg-[#13131b] px-3 py-2 text-sm text-white focus:border-red-700 focus:outline-none"
              >
                <option value="gemini">Gemini Interactions Engine (Active Server Backend)</option>
                <option value="custom-unconfigured">Custom CodGPT Model Slot (Not Connected)</option>
              </select>
            </label>

            {arch && (
              <div className="rounded-xl border border-[#1f1f2a] bg-[#09090d] p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-300">
                  <span>
                    <strong className="text-white">Model:</strong> {arch.activeAdapter.model}
                  </span>
                  <span>
                    <strong className="text-white">Provider:</strong> {arch.activeAdapter.provider}
                  </span>
                </div>
                <div className="text-zinc-400">
                  <strong className="text-zinc-200">Storage:</strong> {arch.storage.current}. Relational schema ready for:{' '}
                  <span className="font-mono text-zinc-300">{arch.storage.targetSchema.join(', ')}</span>.
                </div>
              </div>
            )}
          </section>

          <hr className="border-[#1e1e28]" />

          {/* Data & Export */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Local Guest Data</h3>
              <span className="text-xs text-zinc-500 tabular-nums">{sessionCount} saved chats</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <PWAInstallButton language={lang} />

              <button
                type="button"
                onClick={onExportActiveMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a36] bg-[#13131b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-800/60 hover:text-white transition-colors"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export Active Chat (.md)
              </button>

              <button
                type="button"
                onClick={onExportAllJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2a36] bg-[#13131b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-800/60 hover:text-white transition-colors"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export All History (.json)
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs font-medium text-red-200 hover:bg-red-950/60 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {UI_TEXT.clearHistory[lang]}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearAllChats();
                    setConfirmClear(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-600 transition-colors"
                >
                  Confirm Delete All
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
