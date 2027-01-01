import { useEffect, useState } from 'react';

const NON_TEXT_INPUTS = ['date', 'month', 'range', 'checkbox', 'radio', 'button', 'submit'];

function isTextInput(element: Element | null): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  return element instanceof HTMLInputElement && !NON_TEXT_INPUTS.includes(element.type);
}

/** 文字を入力中か。画面のキーボードが出ているかどうかの代わりに使う */
export function useIsTyping(): boolean {
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let pointerDown = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // ボタンを押している途中で戻すと、画面がずれてその1回が無効になるので、離してから戻す
    const update = (delay: number) => {
      clearTimeout(timer);
      if (isTextInput(document.activeElement)) setTyping(true);
      else if (!pointerDown) timer = setTimeout(() => setTyping(isTextInput(document.activeElement)), delay);
    };
    const onFocus = () => update(0);
    const onBlur = () => setTimeout(() => update(100));
    const onDown = () => {
      pointerDown = true;
      clearTimeout(timer);
    };
    const onUp = () => {
      pointerDown = false;
      update(100);
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
    };
  }, []);

  return typing;
}

/** 画面の下がキーボードに隠れている高さ。スマホのブラウザは、キーボードが出ても画面の高さを変えない */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      // 指で拡大したときも見える範囲は縮むが、キーボードではない
      const hidden = viewport.scale > 1 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      setInset(Math.max(0, Math.round(hidden)));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return inset;
}
