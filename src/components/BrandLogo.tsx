import { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

const LOGO_SRC = '/src/assets/images/codgpt_skull_logo_1797691227681.jpg';

export function BrandLogo({ size = 'sm', showText = true }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'lg'
      ? 'h-24 w-24'
      : size === 'md'
        ? 'h-11 w-11'
        : 'h-9 w-9';

  const textSize =
    size === 'lg'
      ? 'text-3xl tracking-tight'
      : size === 'md'
        ? 'text-xl tracking-tight'
        : 'text-lg tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${dims} relative shrink-0 overflow-hidden rounded-xl bg-[#060608] flex items-center justify-center`}
      >
        {!failed ? (
          <img
            src={LOGO_SRC}
            alt="CodGPT crowned skull emblem"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-contain mix-blend-screen scale-110"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="h-4/5 w-4/5 text-red-600"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M14 22l9-10 9 8 9-8 9 10-4 8H18l-4-8z" fill="rgba(185,28,28,0.28)" />
            <path d="M18 32c0-7 6-12 14-12s14 5 14 12c0 6-3 11-7 13v6H25v-6c-4-2-7-7-7-13z" />
            <circle cx="26" cy="34" r="3.5" fill="#ff2a3c" stroke="none" />
            <circle cx="38" cy="34" r="3.5" fill="#ff2a3c" stroke="none" />
          </svg>
        )}
      </div>
      {showText && (
        <span
          className={`${textSize} font-bold text-white whitespace-nowrap shrink-0`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Cod<span className="text-red-500">GPT</span>
        </span>
      )}
    </div>
  );
}
