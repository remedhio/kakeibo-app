import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';

/** 画面の下がキーボードに隠れている高さ */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setInset(Math.max(0, Dimensions.get('window').height - e.endCoordinates.screenY));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}

/** 文字を入力中か */
export function useIsTyping(): boolean {
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return typing;
}
