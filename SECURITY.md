# 認証・セキュリティ設定（個人利用）

このアプリは自分（と家族）専用です。新規登録は無効にし、既存アカウントのログインだけを許可します。

## 今すぐ手動で行うこと

以下はダッシュボード操作が必要なため、リポジトリだけでは完了しません。

### 1. データベースパスワードのローテーション（必須）

`SETUP.md` にデータベースパスワードがコミットされていたため、**パスワードを再発行**してください。Git の履歴にも残っています。

1. [Database Settings](https://supabase.com/dashboard/project/rnycpllyfzndomosxhrb/settings/database) を開く
2. 「Reset database password」で新しいパスワードを発行する
3. 新しいパスワードはパスワードマネージャにだけ保存する（リポジトリには書かない）

### 2. 新規登録を閉じる（必須）

1. [Authentication → Providers → Email](https://supabase.com/dashboard/project/rnycpllyfzndomosxhrb/auth/providers) を開く
2. **Allow new users to sign up** をオフにする
3. パスワードの最低文字数を 8 以上にする
4. Pro プラン以上なら **Leaked password protection** をオンにする  
   参考: [Password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

ユーザーを追加したくなったら、一時的にサインアップをオンにするか、Authentication → Users から招待します。

### 3. Site URL と Redirect URLs（必須）

パスワード再設定メールのリンク先は、**今開いているサイトの origin + `/reset-password`** です。Supabase は、この URL が **Redirect URLs の許可リストに一致しないとリンク先に使いません**。

1. Vercel → プロジェクト → Settings → Domains で、本番ドメインを確認する（以下 `本番ドメイン` と書く）
2. [URL Configuration](https://supabase.com/dashboard/project/rnycpllyfzndomosxhrb/auth/url-configuration) を開く
3. **Site URL** を `https://本番ドメイン` にする（末尾スラッシュなし）
4. **Redirect URLs** を次の行だけにする。ほかの行は消す

| 用途 | 貼る値 |
|------|--------|
| 本番の再設定画面 | `https://本番ドメイン/reset-password` |
| ローカルで再設定を試すときだけ | `http://localhost:8081/reset-password` |

#### ワイルドカードを使わない

Redirect URLs に `*` を含む `vercel.app` の行があれば**消してください**。`vercel.app` は他人も使うドメインなので、再設定のリンク先は自分の本番ドメインだけに限ります。

そのため、プレビュー版（デプロイごとに変わる URL）ではパスワードを再設定できません。本番の画面から行ってください。身に覚えのない再設定メールのリンクは開かないでください。

#### 動きの確認

1. 本番サイトのサインイン画面で自分のメールを入れ、「パスワードを忘れた」を押す
2. **同じブラウザ**でメールのリンクを開く（別のブラウザや端末では使えません）
3. 「新しいパスワードを設定」の入力欄が出ること

入力欄が出ないときは、Redirect URLs と本番ドメインが一字一句同じか、リンクの期限が切れていないかを確認してください。入力の途中で画面を再読み込みしたときも、申し込みからやり直します。

### 4. データベース権限の適用

`supabase/migrations/20260828150000_harden_grants_and_member_insert.sql` を SQL Editor で実行するか、Supabase CLI でマイグレーションを適用します。

これで未ログイン（`anon`）はテーブルに触れず、世帯メンバーの自己加入もできなくなります。

続けて `supabase/migrations/20261231150000_require_own_category_refs.sql` を実行します。記録とカテゴリが、他人のカテゴリを参照できなくなります。既存のデータは変わりません。

### 5. パスワード変更の保護（推奨）

Authentication → Providers → Email の **Secure password change** をオンにします。ログインしてから時間がたった状態では、再認証なしにパスワードを変えられなくなります。アプリの画面でも再設定メールから開いたときだけ変更できるようにしていますが、画面側の制限だけでは API を直接呼ぶ操作を防げません。

### 6. 任意: ログインの Bot 対策

Authentication → Bot and Abuse Protection で CAPTCHA を有効にできます。

## Node.js（2026-10-21）

2026-10-21 のリリースは Node.js 22 / 24 / 26 本体の修正です。修正版は 22.23.4、24.22.1、26.12.1。深刻度の最大は HIGH です。主なものは次のとおりです。

- Brotli 展開時の範囲外書き込み（CVE-2026-111497）。22 / 24 / 26
- `dns.resolve` が NUL バイトで名前を切る（CVE-2026-105482）。22 / 24 / 26
- TLS のホスト名検証を迂回できる不具合（CVE-2026-106069 は 22 / 24 / 26、CVE-2026-105483 は 24 / 26）

公開サイトの配信物は `npx expo export --platform web` の静的ファイルです。Vercel（`vercel.json`）または Netlify（`netlify.toml`）の CDN が配り、ブラウザ上の JS が Supabase と通信します。このリポジトリに `astro.config.cloudflare.mjs` と `wrangler.jsonc` はなく、上記の Brotli / OpenSSL / c-ares / `dns.resolve` は配信経路に載っていません。

当たるのは Node.js 上で動かす作業です。ローカルの `npm run web`、テスト、GitHub Actions、ホスティング側のビルドがそれです。開発と CI は 22.23.4 に固定しています（`.nvmrc` と `.github/workflows/ci.yml`）。Vercel のビルドはメジャー単位で、パッチは Vercel が配信します。バージョンの指定は `.nvmrc` と CI に置き、`package.json` の `engines` には書いていません（範囲指定は Vercel 上で最新の 24 系に解決されるため）。

## アプリ側で入っている対策

- 公開サインアップ API をクライアントから削除
- ログイン失敗メッセージを一般化（メール有無を漏らさない）
- PKCE + 起動時の `getUser()` によるセッション検証
- ルートの AuthGate（未ログインは `/sign-in`、復旧中は `/reset-password`）
- パスワード再設定フロー（メールのリンクから開いたときだけ変更できる）
- 認証情報を URL から読むのは再設定画面のコードだけ（細工したリンクでログアウトさせられない）
- クエリの `user_id` 絞り込み（RLS に加えて）
- Vercel のセキュリティヘッダ（CSP など）
