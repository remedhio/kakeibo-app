# スマホで使う・確認する

## 普段使うとき

スマホのブラウザで本番の Web 版を開きます: https://kakeibo-app-ecru.vercel.app

このアプリの主な対象は Web 版です。iOS / Android のネイティブ版は配布しておらず、動作も確認していません。

## 開発中に Expo Go で開く

1. スマホに [Expo Go](https://expo.dev/go) を入れる
2. PC とスマホを同じ Wi-Fi につなぐ
3. プロジェクトのディレクトリで実行する

```bash
npx expo start
```

4. ターミナルに出た QR コードを読み取る（iOS はカメラ、Android は Expo Go の「Scan QR code」）

`npm start` と `npm run web` は Web 版を開くコマンドです。

### 制限

- ログイン状態は保存されず、アプリを閉じるとログインし直しになります
- 再設定メールからのパスワード変更は、Web 版だけで使えます

### 接続できないとき

- PC のファイアウォールがポート 8081 をふさいでいないか確認する
- 別のネットワークからつなぐ場合は `npx expo start --tunnel` を使う

## シミュレーター・実機でビルドする

```bash
# iOS（Mac と Xcode が必要）
npx expo run:ios

# Android（Android Studio が必要）
npx expo run:android
```

実機に入れるときは `--device` を付けます。
