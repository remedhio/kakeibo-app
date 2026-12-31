import { router } from 'expo-router';

/** アプリを新しく開いたか。再読み込みや、ブラウザの「戻る」で開き直したときは false */
export function isFreshVisit(): boolean {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) return true;
  const [entry] = performance.getEntriesByType('navigation') as { type?: string }[];
  return !entry?.type || entry.type === 'navigate';
}

/** 開いた元の画面へ戻る。直接開いたときは収支へ */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate('/(tabs)/entries');
}
