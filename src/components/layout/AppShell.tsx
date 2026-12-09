import type { ReactNode } from 'react';

import { copy } from '@/copy';

export interface AppShellProps {
  children: ReactNode;
  className?: string;
}

export const AppShell = ({ children, className }: AppShellProps) => {
  const mainClasses = [
    'mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-6 py-5 outline-none',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="min-h-dvh bg-base text-ink">
      <a
        href="#main"
        className="sr-only rounded-sm border border-line-strong bg-overlay px-4 py-2 font-sans text-sm font-medium text-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
      >
        {copy.a11y.skipToContent}
      </a>

      <main id="main" tabIndex={-1} className={mainClasses}>
        {children}
      </main>
    </div>
  );
};
