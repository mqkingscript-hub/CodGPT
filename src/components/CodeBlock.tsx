import { Check, Code2, Copy, Download } from 'lucide-react';
import { Highlight, themes, type Language } from 'prism-react-renderer';
import { useState } from 'react';
import type { AppLanguage } from '../types/codgpt';
import { extensionForLanguage, sanitizeFilename } from '../utils/codgpt';
import { UI_TEXT } from '../utils/i18n';

interface CodeBlockProps {
  code: string;
  language: string;
  filename?: string | null;
  appLanguage: AppLanguage;
  onOpenInEditor: (code: string, language: string, filename?: string | null) => void;
}

function mapPrismLanguage(lang: string): Language {
  const norm = lang.toLowerCase();
  if (norm === 'py' || norm === 'python') return 'python';
  if (norm === 'js' || norm === 'javascript') return 'javascript';
  if (norm === 'jsx') return 'jsx';
  if (norm === 'ts' || norm === 'typescript') return 'typescript';
  if (norm === 'tsx') return 'tsx';
  if (norm === 'html' || norm === 'htm' || norm === 'xml') return 'markup';
  if (norm === 'css' || norm === 'scss') return 'css';
  if (norm === 'json') return 'json';
  if (norm === 'sql') return 'sql';
  if (norm === 'bash' || norm === 'sh' || norm === 'shell') return 'bash';
  if (norm === 'yaml' || norm === 'yml') return 'yaml';
  if (norm === 'md' || norm === 'markdown') return 'markdown';
  return 'typescript';
}

export function CodeBlock({
  code,
  language,
  filename,
  appLanguage,
  onOpenInEditor,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const handleDownload = () => {
    const ext = extensionForLanguage(language);
    const name = filename ? sanitizeFilename(filename) : `snippet.${ext}`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name.split('/').pop() ?? name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const prismLang = mapPrismLanguage(language);

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#23232c] bg-[#0a0a0e]">
      <div className="flex items-center justify-between gap-2 border-b border-[#1d1d26] bg-[#101016] px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-zinc-300 font-mono truncate">
            {filename || language || 'code'}
          </span>
          {filename && language && (
            <span className="text-xs text-zinc-500 whitespace-nowrap shrink-0">
              {language}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenInEditor(code, language, filename)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-red-950/50 hover:text-red-200 transition-colors whitespace-nowrap shrink-0"
            title={UI_TEXT.openInEditor[appLanguage]}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{UI_TEXT.editor[appLanguage]}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
            aria-label={UI_TEXT.download[appLanguage]}
            title={UI_TEXT.download[appLanguage]}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                <span className="text-red-300">{UI_TEXT.copied[appLanguage]}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{UI_TEXT.copy[appLanguage]}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Highlight theme={themes.vsDark} code={code} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={`${className} p-4 text-[13px] leading-relaxed font-mono m-0`}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })} className="table-row">
                  <span className="table-cell pr-4 text-right select-none text-zinc-600 tabular-nums text-[12px]">
                    {i + 1}
                  </span>
                  <span className="table-cell">
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({ token })} />
                    ))}
                  </span>
                </div>
              ))}
            </pre>
          )}
        </Highlight>
      </div>
    </div>
  );
}
