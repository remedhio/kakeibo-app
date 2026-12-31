# ローカル開発環境のセットアップ

## 前提条件

- Node.js 22.23.4 以上（22 系）。24 系は 24.22.1 以上、26 系は 26.12.1 以上。リポジトリの `.nvmrc` は `22.23.4`
- Supabase プロジェクトが作成済みであること
- 環境変数（`.env`ファイル）が設定されていること

2026-10-21 の Node.js セキュリティリリース（最大 HIGH）より前の 22 / 24 / 26 は対象です。公開サイトのリクエスト処理は静的ファイルなので、この修正の対象外です。詳細は [SECURITY.md](SECURITY.md) の「Node.js（2026-10-21）」を見てください。

## ステップ1: データベーススキーマの適用

[SETUP.md](SETUP.md) のステップ3を見てください。新しいデータベースなら 3-2、すでに使っているデータベースなら 3-3 です。

## ステップ2: 環境変数の確認

プロジェクトルート（`kakeibo-app`ディレクトリ）に`.env`ファイルがあることを確認：

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

`.env`ファイルがない場合は作成してください。

## ステップ3: 依存関係のインストール

```bash
cd kakeibo-app
npm install
```

## ステップ4: ローカル開発サーバーの起動

### Web版で起動（ブラウザで確認）

```bash
npm run web
```

ブラウザが自動的に開き、`http://localhost:8081` でアプリが表示されます。

### モバイル版で起動（Expo Go・シミュレーター）

[MOBILE_SETUP.md](MOBILE_SETUP.md) を見てください。

## ステップ5: 動作確認

1. アプリが起動したら、ログイン画面が表示されます
2. 既存のアカウントでログイン
3. **カテゴリ画面**に移動
4. 支出カテゴリを追加する際、親カテゴリ（固定費・変動費・特別費・投資）が自動的に作成されていることを確認
5. 親カテゴリを選択してから子カテゴリ（例：食費、外食費、家賃など）を追加
6. **収支画面**に移動
7. 支出を記録する際、親カテゴリ→子カテゴリの順で選択できることを確認

## トラブルシューティング

### エラー: "parent_id" column does not exist

データベースに `parent_id` のカラムがありません。古い版で作ったデータベースの可能性があります。`supabase/schema.sql` の `categories` の定義と見比べてください。

### エラー: Cannot find module

依存関係がインストールされていません。以下を実行：

```bash
npm install
```

### 環境変数が読み込まれない

`.env`ファイルが正しい場所（`kakeibo-app`ディレクトリ）にあることを確認してください。

### カテゴリが表示されない

1. Supabaseダッシュボードで`categories`テーブルを確認
2. `parent_id`カラムが存在することを確認
3. カテゴリ画面を開いて、親カテゴリが自動的に作成されることを確認

## 開発時の便利なコマンド

```bash
# 開発サーバーを起動（Web版）
npm run web

# ビルド（Web版）
npm run build

# ビルド結果をプレビュー
npm run preview:web
```

## 参考

- [Expo Documentation](https://docs.expo.dev/)
- [Supabase Documentation](https://supabase.com/docs)
