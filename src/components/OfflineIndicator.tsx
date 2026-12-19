import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import type { AppLanguage } from '../types/codgpt';

interface OfflineIndicatorProps {
  language: AppLanguage;
}

export function OfflineIndicator({ language }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg border border-red-800/80 bg-[#1a0d10] px-3 py-2 text-xs font-medium text-red-200 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-red-400 shrink-0" aria-hidden="true" />
      <span>
        {language === 'km'
          ? 'គ្មានអ៊ីនធឺណិត — កំពុងប្រើទិន្នន័យដែលបានរក្សាទុក។'
          : 'Offline — showing locally cached workspace.'}
      </span>
    </div>
  );
}
