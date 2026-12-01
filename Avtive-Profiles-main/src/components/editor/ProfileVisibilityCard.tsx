'use client';

import React from 'react';
import { Globe, Lock } from 'lucide-react';
import { ThemeConfig } from '@/components/ui/themeStyles';

interface ProfileVisibilityCardProps {
  value: 'public' | 'private';
  onChange: (next: 'public' | 'private') => void;
  theme?: ThemeConfig;
}

export function ProfileVisibilityCard({ value, onChange, theme }: ProfileVisibilityCardProps) {
  const isPrivate = value === 'private';

  return (
    <section
      aria-label="Profile visibility"
      className={`rounded-2xl border p-3.5 @md:p-4 flex flex-wrap @sm:flex-nowrap items-center justify-between gap-2.5 @md:gap-3 ${theme
          ? `${theme.cardBorder} ${theme.subCardBg}`
          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111111]'
        }`}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2">
          {isPrivate ? (
            <Lock className={`w-4 h-4 ${theme ? theme.accentText : 'text-zinc-900 dark:text-white'} shrink-0`} />
          ) : (
            <Globe className={`w-4 h-4 ${theme ? theme.accentText : 'text-zinc-900 dark:text-white'} shrink-0`} />
          )}
          <h3 className={`text-xs @md:text-sm font-semibold ${theme ? theme.textPrimary : 'text-zinc-950 dark:text-white'}`}>
            Profile visibility
          </h3>
        </div>
        <p className={`text-[11px] @md:text-xs ${theme ? theme.textMuted : 'text-zinc-500 dark:text-zinc-400'}`}>
          Private shows your name only
        </p>
      </div>

      <div
        role="group"
        aria-label="Choose profile visibility"
        className={`inline-flex items-center p-1 rounded-xl border shrink-0 ${theme
            ? `${theme.cardBg} ${theme.cardBorder}`
            : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
          }`}
      >
        <button
          type="button"
          onClick={() => onChange('public')}
          aria-pressed={!isPrivate}
          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${!isPrivate
              ? theme
                ? `${theme.btnPrimary} shadow-2xs`
                : 'bg-black text-white dark:bg-white dark:text-black shadow-2xs'
              : theme
                ? `${theme.textSecondary} hover:opacity-90`
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
        >
          Public
        </button>
        <button
          type="button"
          onClick={() => onChange('private')}
          aria-pressed={isPrivate}
          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${isPrivate
              ? theme
                ? `${theme.btnPrimary} shadow-2xs`
                : 'bg-black text-white dark:bg-white dark:text-black shadow-2xs'
              : theme
                ? `${theme.textSecondary} hover:opacity-90`
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
        >
          Private
        </button>
      </div>
    </section>
  );
}
