const RESET_PATH = '/reset-password';

/** 再設定メールのリンクに付いてくる、1回だけ使えるコード */
export function resetCodeFrom({ pathname, search }: { pathname: string; search: string }): string | null {
  if (pathname.replace(/\/$/, '') !== RESET_PATH) return null;
  return new URLSearchParams(search).get('code') || null;
}

/** 今開いているURLのコード（Web のみ）。1回限りなので、再読み込みで使い回されても交換は失敗する */
export function currentResetCode(): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  return resetCodeFrom(window.location);
}
