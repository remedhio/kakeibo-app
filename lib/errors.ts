const NETWORK_ERROR_MESSAGE = '通信できませんでした。接続を確認して、もう一度お試しください。';

/** Chrome: "Failed to fetch" / Safari: "Load failed" / Firefox: "NetworkError ..." / RN: "Network request failed" */
export function isNetworkError(error: { message?: string; status?: number | null }): boolean {
  if (error.status === 0) return true;
  const message = (error.message ?? '').toLowerCase();
  return message.includes('fetch') || message.includes('network') || message.includes('load failed');
}

/** 「保存に失敗しました。<理由>」の形で、画面に出す文章を作る */
export function failureMessage(title: string, error: unknown): string {
  const e = (error ?? {}) as { message?: string; status?: number | null };
  const reason = isNetworkError(e) ? NETWORK_ERROR_MESSAGE : e.message || 'もう一度お試しください。';
  return `${title}。${reason}`;
}
