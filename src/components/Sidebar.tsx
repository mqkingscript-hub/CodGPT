import {
  MessageSquarePlus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppLanguage, ChatSession } from '../types/codgpt';
import { UI_TEXT } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  language: AppLanguage;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onOpenSettings: () => void;
  onToggleLanguage: (lang: AppLanguage) => void;
}

export function Sidebar({
  sessions,
  activeSessionId,
  language,
  mobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onOpenSettings,
  onToggleLanguage,
}: SidebarProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [sessions, query]);

  const content = (
    <aside className="flex h-full w-[272px] flex-col bg-[#0a0a0e] border-r border-[#1d1d26]">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#181820]">
        <BrandLogo size="sm" />
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="px-3 pt-3 pb-2 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-600 transition-colors"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>{UI_TEXT.newChat[language]}</span>
        </button>

        <div className="relative">
          <Search
            className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={UI_TEXT.searchChats[language]}
            aria-label={UI_TEXT.searchChats[language]}
            className="w-full rounded-lg border border-[#22222c] bg-[#111117] py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-red-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        <p className="px-2.5 pb-1.5 text-xs font-medium text-zinc-500">
          {UI_TEXT.history[language]}
        </p>

        {filtered.length === 0 ? (
          <p className="px-2.5 py-6 text-center text-xs text-zinc-500">
            {UI_TEXT.noHistory[language]}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((session) => {
              const isActive = session.id === activeSessionId;
              return (
                <li key={session.id} className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSession(session.id);
                      onCloseMobile();
                    }}
                    className={`w-full rounded-lg px-2.5 py-2 pr-8 text-left transition-colors ${
                      isActive
                        ? 'bg-[#1a1012] text-white border border-red-900/50'
                        : 'text-zinc-300 border border-transparent hover:bg-[#14141b] hover:text-white'
                    }`}
                  >
                    <span className="block text-[13px] font-medium truncate">
                      {session.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-zinc-500 tabular-nums">
                      {session.mode.charAt(0).toUpperCase() + session.mode.slice(1)} · {session.messages.length} msgs
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    aria-label={`Delete '${session.title}'`}
                    className="absolute right-1.5 rounded-md p-1 text-zinc-500 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-red-950/60 hover:text-red-300 transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-[#181820] p-3 space-y-2.5">
        <div
          className="grid grid-cols-2 gap-1 rounded-lg bg-[#111117] p-1 border border-[#1f1f28]"
          role="group"
          aria-label="Interface language"
        >
          <button
            type="button"
            onClick={() => onToggleLanguage('en')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              language === 'en'
                ? 'bg-red-700 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onToggleLanguage('km')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              language === 'km'
                ? 'bg-red-700 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            ភាសាខ្មែរ
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] text-zinc-500 truncate">
            {UI_TEXT.guestSession[language]}
          </span>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-[#16161f] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{UI_TEXT.settings[language]}</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:flex h-full shrink-0">{content}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
}
