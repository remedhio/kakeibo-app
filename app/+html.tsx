import { ScrollViewStyleReset } from 'expo-router/html';
import { type PropsWithChildren } from 'react';
import { colors, fonts, typography } from '@/constants/theme';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content={colors.canvas} />
        <ScrollViewStyleReset />
        <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Inter:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <style dangerouslySetInnerHTML={{ __html: rootStyle }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const rootStyle = `
  html, body, #root {
    height: 100%;
    background-color: ${colors.canvas};
    color: ${colors.ink};
    font-family: ${fonts.sans};
    font-variant-numeric: tabular-nums;
    -webkit-text-size-adjust: 100%;
    -webkit-tap-highlight-color: transparent;
  }
  * {
    box-sizing: border-box;
  }
  input, button, textarea, select {
    font-family: inherit;
    font-size: ${typography.input.fontSize}px;
  }
  :focus-visible {
    outline: 2px solid ${colors.focus};
    outline-offset: 2px;
  }
  input[type="date"],
  input[type="month"] {
    min-height: 44px;
    max-width: 100%;
  }
  @media (max-width: 640px) {
    body {
      overscroll-behavior-y: none;
    }
  }
`;
