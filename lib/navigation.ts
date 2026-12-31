import { router } from 'expo-router';

/** 開いた元の画面へ戻る。直接開いたときは収支へ */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate('/(tabs)/entries');
}
