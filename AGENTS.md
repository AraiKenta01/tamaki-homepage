# 玉置優里ホームページ — プロジェクト設計方針

このファイルはCLAUDE.mdからシンボリックリンクされている。Orcaのworktreeで機能ごとに並行実装するため、
各セッションが最初にこれを読むことで、既に決まっている設計判断を再確認・再議論せずに実装へ進めること。

## 何を作っているか

ミュージシャン玉置優里のオフィシャルサイト。阿部寛のホームページ・2chまとめサイト的な「古の質感」を狙いつつ、
来客カウンター・掲示板・簡易ブロック崩しなどの遊び要素を持たせる。最低限載せる情報は自己紹介・スケジュール・
ディスコグラフィー。

## 絶対に外してはいけない制約

- **管理者（玉置）はIT知識が皆無。** コンテンツ更新はGit/Markdown/管理画面の複雑さを一切意識させない設計にすること。
- **脆弱性対策のための継続メンテナンスは原則行わない。** 重大な脆弱性が出たときだけ対応する運用前提。実装は
  「攻撃対象領域を増やさない」「自動防御で完結させる」方向を常に優先する。承認制モデレーションのような
  「誰かが継続的に手を動かす」運用は原則導入しない。
- **非常に軽量であること。** 不要なJS・重い依存関係・自前ホスティングの大容量アセットは避ける。
- **コストはドメイン代以外無料。** Cloudflare無料枠に収まる設計を維持する。

## 技術スタックと理由

- **静的サイト生成: Astro**（Zero JS by default、Sveltia CMSとの連携実績重視）
- **ホスティング: Cloudflare Workers（静的アセット配信）+ D1** — サイト・関数・DBが1アカウントで完結し、
  非IT管理者向け運用がシンプルになるため。GitHub連携でpush=自動デプロイ。
  > 補足: ダッシュボードの「Workers & Pages → Create → Pages」から接続しても、実体は`*.pages.dev`ではなく
  > `*.workers.dev`の**Workers（静的アセット付き）**としてデプロイされる（2026年9月時点でCloudflareが
  > Pages機能をWorkersに統合している）。**そのため`/functions`のファイルベースルーティング（Pages Functions
  > 方式）は使えない。** 動的なAPIは単一のWorkerエントリポイント（`src/index.ts`、`wrangler.jsonc`の`main`）
  > 内でルーティングし、`assets.run_worker_first: ["/api/*"]`で`/api/*`だけWorkerを優先させ、それ以外は
  > 静的アセット（`env.ASSETS.fetch(request)`）にフォールバックする構成にしている。各機能のAPIハンドラは
  > `src/api/*.ts`に1ファイルずつ置き、`src/index.ts`からインポートして呼び出す。
- **コンテンツ管理: Sveltia CMS**（Git連携ヘッドレスCMS、`/admin/`）。玉置はフォームに入力して保存ボタンを押すだけ。
  Git/Markdownは一切見せない。
- **CMSログイン: 2段階。**
  1. Cloudflare Access（メールのワンタイムコード）で`/admin/*`への到達を許可リストのメールアドレスだけに制限。
     許可リストは Access Policy `CMS admin email allowlist`（app id `a5b027e1-e7a5-4fe8-85f2-611619d4ecab`）。
     2026年9月時点で `japanesekentai@gmail.com` / `tamabone119@gmail.com` / `yuritamakitrombone@gmail.com` を許可。
     セッション有効期限は730h（約1ヶ月）に延長済み。IdPは明示的に作成した `One-time PIN`
     （`allowed_idps` で固定、`auto_redirect_to_identity: true`）のみを許可している。
     **注意**: Zero Trust組織を新規作成すると、デフォルトIdPが「Cloudflareアカウントでログイン」になり
     One-time PINが自動では追加されない（2026年9月時点の挙動）。One-time PINを明示的に作成し
     `allowed_idps` に指定しないと、許可リストのメールアドレスでも
     "Cloudflare sign-in is restricted to members of the account" というエラーでログインできない。
  2. Sveltia CMS自体はGitHub PAT方式（画面の「アクセストークンを使用してログイン」）。
     OAuthアプリやCloudflare Worker経由の代行は不要（Sveltia CMSが標準でPATログインをサポートしているため）。
     玉置にGitHubアカウントは持たせない — **kentaが自分のGitHubでfine-grained PAT
     （このリポジトリのみ、Contents + Pull requests: Read and write）を発行し、トークン文字列を
     直接本人に渡す**運用。トークンはブラウザのlocalStorageに保存されるため、一度ログインすれば
     以降は同じブラウザでは再入力不要。

## 機能ごとの設計方針

- **掲示板**: 誰でも投稿可、承認制にはしない（モデレーション運用を前提にできないため）。
  Cloudflare Turnstile + レート制限 + NGワードフィルタで自動防御。投稿は削除せず全件保持し、
  過去ログ保管庫（ページネーション）として蓄積する。
- **来客カウンター**: 単純な総アクセス数カウンターのみ。ユニーク判定・日別集計はしない
  （個人情報保護の考慮を増やさないため）。
- **ブロック崩し**: クライアント完結、ハイスコアはlocalStorage保存のみ。ただし将来ランキング機能を
  追加したい意向があるため、ゲームロジックとスコア送信ロジックは分離しておくこと。
- **ディスコグラフィー**: 音源は自前ホスティングせず、Spotify/YouTube等の公式埋め込みプレイヤーを使う
  （著作権リスクと軽量性のため）。
- **お仕事**（`/works/`）: 発注者向けに、できる仕事と作風のサンプルを載せる。CMSの「お仕事」で仕事ごとに
  説明とサンプル（URLを貼るだけ。行き先のサービス名はURLから自動判定）を入れ子で持つ。サンプルは埋め込まず
  リンクにする（SoundCloud・Instagramの埋め込みは重く追跡も入るため）。料金は載せず見積りと書く。
  依頼はメールのみ（フォームは攻撃対象領域とメンテナンスが増えるため作らない）。
- **スケジュール**: CMS上では全件（過去分含む）を1コレクションとして管理し、表示側で開催日により
  自動フィルタして未来分のみ出す。過去分のデータは削除しない。

## ディレクトリ構成

- `/src` — Astroソース（コンポーネント、ページ、Content Collections）
- `/src/index.ts` — Workerのエントリポイント（`/api/*`のルーティング、それ以外は静的アセットにフォールバック）
- `/src/api` — 各API機能のハンドラ（カウンター、掲示板投稿 等）。1機能1ファイル
- `/public` — 静的アセット（`/public/admin`にSveltia CMS）
- `/migrations` — Cloudflare D1のSQLマイグレーション

`worker-configuration.d.ts`（`env.DB` 等の型、gitignore対象）は `npm run types` で生成する。
Orcaのsetup（`npm ci && npx wrangler types`）とCIでは自動で生成される。

## 開発フロー

- **worktreeは必ずOrca経由で作る**（`orca worktree create --repo path:<このリポジトリ> --name <name>`、
  またはOrcaの画面）。置き場所は `~/orca/workspaces/tamaki-homepage/<name>`、ブランチ名はOrcaの既定の
  `AraiKenta01/<name>`。`git worktree add` で作ったworktreeはOrcaに表示されない（外部worktreeは非表示設定）。
- 実装 → `npm run verify` が通る → PRで`main`にマージ → Orcaでworktreeを削除。
- `main`は常にデプロイ可能な状態を維持する。`main`には直接pushせず、必ずPRを通す
  （`.claude/settings.json` でdeny済み）。
- **公開サイトなので品質を優先する。** 検証は3層:
  1. Claude Code hooks（`.claude/settings.json`）— 編集したファイルにPrettier、終了時に変更があれば `npm run check`。
  2. `npm run verify` — 型生成・format・lint・型チェック・ビルド・E2E。PRを出す前に必ず通す。
  3. CI（GitHub Actions）— PRごとに `npm run verify` を実行。`main`のルールセットでCI（ジョブ名`verify`）の
     合格をマージ条件にする。
- **E2E（Playwright、`e2e/`）** は `npm run test:e2e`。Turnstileのテスト用キーでビルドしたdistを
  `wrangler dev` + 空のローカルD1で配信し、`/api/*` まで通して試す（`playwright.config.ts`）。
  - テストはCMSのコンテンツに依存させず「性質」を確かめる（例: 表示中の公演はすべて今日以降）。
    玉置がCMSで記事を変えてもE2Eが落ちないようにするため。
  - 機能を足したら、その機能のE2Eも足す。
  - IPごとの挙動（カウンター・レート制限）はテストごとに `useUniqueIp`（`e2e/helpers.ts`）で別IPにする。
- **ルールセットのadmin bypassはCMSのため。** Sveltia CMSはkentaのPATで`main`に直接コミットするので、
  ルールセットはRepository adminを例外にしている。コンテンツ更新はCIを通らずに`main`へ入るが、ビルドが
  失敗すればCloudflareはデプロイしないので公開中のサイトは前の版のまま残る。CMSをPR方式（editorial workflow）
  にすると玉置に「公開」操作が増えるため採用しない。
- **見た目を変えたら、PRを出す前に平成の質感レビューを通す。** 対象は `src/styles/`・`src/pages/`・
  `src/layouts/`・`src/components/`・`src/scripts/breakout/`・`public/` の画像を変えたPR。
  1. `npm run screenshots`（全ページをdesktop/mobileで撮影、ブロック崩しは連続コマも。出力は `screenshots/`）
  2. `heisei-reviewer` サブエージェントに判定させる。実装の説明は渡さない（スクショと基準だけで判定させるため）。
  3. 必須の指摘がなくなるまで直して1〜2を繰り返す（最大3往復）。3往復で残った指摘はPR本文に書いて判断をkentaに委ねる。
     レビューはサイト全体を判定するので、そのPRの対象外の指摘（別のPRで直す予定の部分）は直さず、
     PR本文に「後続PRで対応」として残す。
  4. PR本文にレビューの往復（指摘と対応）を載せる。kentaはCloudflareのプレビューURLで実物を見てマージする。
  - 判断基準は `docs/heisei-style.md` だけに置く。kentaから見た目の指摘をもらったら、その「指摘の蓄積」に
    なぜダメかと一緒に追記する。
  - レビューはローカルのClaude Codeだけで動かす。CIに入れるとAnthropic APIの従量課金が発生し
    「コストはドメイン代以外無料」に反するため。
- `src/content/` はCMSが書き出すのでPrettierの対象外。CMSの保存で書式が変わってもCIを落とさないため。
- GitHub Dependabotのセキュリティアラートを有効化し、Critical/Highのみ自動Issue化。通知は開発者のみに届き、
  玉置には届かない。

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
