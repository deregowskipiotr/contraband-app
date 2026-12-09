import { useSyncExternalStore } from 'react';

import { normalizeCode } from '@/domain/codes';

export type AppRoute =
  | { kind: 'landing' }
  | { kind: 'room'; code: string };

export const parseRoute = (pathname: string): AppRoute => {
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  const match = /^\/room\/([^/]+)$/.exec(trimmed);
  if (!match) {
    return { kind: 'landing' };
  }

  let rawSegment = match[1];
  try {
    rawSegment = decodeURIComponent(rawSegment);
  } catch {
    // Keep raw segment if URI decoding fails.
  }

  const code = normalizeCode(rawSegment);
  if (!code) {
    return { kind: 'landing' };
  }

  return { kind: 'room', code };
};

export const roomPath = (code: string): string =>
  `/room/${encodeURIComponent(normalizeCode(code))}`;

export const navigate = (
  path: string,
  options: { replace?: boolean } = {},
): void => {
  if (typeof window === 'undefined') {
    return;
  }

  const current = window.location.pathname;
  if (current === path) {
    return;
  }

  if (options.replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }

  window.dispatchEvent(new PopStateEvent('popstate'));
};

const subscribeToRoute = (onStoreChange: () => void): (() => void) => {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('popstate', onStoreChange);
  return () => {
    window.removeEventListener('popstate', onStoreChange);
  };
};

const getCurrentPathname = (): string =>
  typeof window === 'undefined' ? '/' : window.location.pathname;

export const useRoute = (): AppRoute => {
  const pathname = useSyncExternalStore(
    subscribeToRoute,
    getCurrentPathname,
    () => '/',
  );
  return parseRoute(pathname);
};
