import { useEffect } from 'react';
import type { RefObject } from 'react';

export const useFocusOnPhaseChange = (
  headingRef: RefObject<HTMLHeadingElement | null>,
  key: string,
): void => {
  useEffect(() => {
    headingRef.current?.focus();
  }, [headingRef, key]);
};
