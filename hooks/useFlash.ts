import { useEffect, useSyncExternalStore } from 'react';
import { useIsFocused } from '@react-navigation/native';

type Flash = { message: string } | null;
let current: Flash = null;
const listeners = new Set<() => void>();

function set(next: Flash) {
  current = next;
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** このあと戻る画面に、完了のお知らせを出す */
export const showFlash = (message: string) => set({ message });

/** 前の画面から渡されたお知らせ。4秒たつか、画面を離れると消える */
export function useFlash(): string | null {
  const focused = useIsFocused();
  const flash = useSyncExternalStore(subscribe, () => current, () => null);

  useEffect(() => {
    if (!focused || !flash) return;
    const timer = setTimeout(() => set(null), 4000);
    return () => clearTimeout(timer);
  }, [focused, flash]);
  useEffect(() => {
    if (!focused) set(null);
  }, [focused]);

  return focused && flash ? flash.message : null;
}
