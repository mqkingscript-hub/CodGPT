import { MonitorDown, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AppLanguage } from '../types/codgpt';

interface PWAInstallButtonProps {
  language: AppLanguage;
  compact?: boolean;
}

export function PWAInstallButton({ language, compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const label = language === 'km' ? 'ដំឡើងលើ PC' : 'Install App';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/35 px-2.5 py-1.5 text-xs font-medium text-red-200 hover:bg-red-900/50 hover:text-white transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-600 transition-colors whitespace-nowrap shrink-0'
        }
        title={label}
      >
        <MonitorDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="codgpt-install-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#262632] bg-[#0c0c11] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="codgpt-install-title"
                className="text-base font-semibold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {language === 'km' ? 'ដំឡើង CodGPT ជាកម្មវិធីលើ PC / ទូរស័ព្ទ' : 'Install CodGPT as a Desktop App'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                {language === 'km'
                  ? 'នៅលើ Safari៖ ចុចប៊ូតុង Share → អូសចុះក្រោមហើយជ្រើស Add to Home Screen។'
                  : 'In Safari on iPhone or iPad, tap Share and select Add to Home Screen.'}
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-zinc-300">
                <p>
                  {language === 'km'
                    ? 'របៀបដំឡើងភ្លាមៗលើ Windows PC (Chrome ឬ Microsoft Edge)៖'
                    : 'Install directly on Windows PC (Chrome or Microsoft Edge):'}
                </p>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs text-zinc-400">
                  <li>
                    {language === 'km'
                      ? 'បើកតំណ CodGPT នៅក្នុង Chrome ឬ Edge។'
                      : 'Open the CodGPT app URL in Chrome or Edge.'}
                  </li>
                  <li>
                    {language === 'km'
                      ? 'ចុចរូបតំណាង Install (អេក្រង់កុំព្យូទ័រមានសញ្ញាព្រួញ) នៅខាងស្តាំរបារអាសយដ្ឋាន ឬ Menu → Apps → Install CodGPT។'
                      : 'Click the Install icon on the right side of the address bar, or open Menu → Apps → Install CodGPT.'}
                  </li>
                  <li>
                    {language === 'km'
                      ? 'CodGPT នឹងដំណើរការជាផ្ទាំងកម្មវិធីដាច់ដោយឡែក និងមាន icon លើ Desktop / Taskbar។'
                      : 'CodGPT opens in its own standalone window with a Desktop and Taskbar shortcut.'}
                  </li>
                </ol>
                <p className="rounded-lg border border-[#22222c] bg-[#111117] px-3 py-2 text-xs text-zinc-400">
                  {language === 'km'
                    ? 'ចង់បានឯកសារ .exe ពិតប្រាកដ? គម្រោងនេះមានឯកសារ Electron និង GitHub Actions រួចជាស្រេចនៅក្នុង BUILD_WINDOWS_EXE.md។'
                    : 'Need a standalone Windows .exe installer? Electron packaging and a GitHub Actions workflow are included in BUILD_WINDOWS_EXE.md.'}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-red-700 py-2 text-sm font-semibold text-white hover:bg-red-600 transition-colors"
            >
              {language === 'km' ? 'យល់ព្រម' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
