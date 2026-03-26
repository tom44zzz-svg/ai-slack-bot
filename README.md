# AI分身 Slack Bot

Claude APIを使ったSlack Bot。メンションやDMに自動返信します。

## セットアップ（3ステップ）

### 1. このフォルダをターミナルで開いてセットアップ

```bash
bash setup.sh
```

APIキーを聞かれるので入力するだけ。あとは全自動です。

### 2. サーバーを起動

```bash
npm start
```

### 3. ngrokでSlackからアクセスできるようにする

別のターミナルで：

```bash
ngrok http 3000
```

表示された URL（例: `https://xxxx.ngrok-free.app`）をコピーして、
Slack App の **Event Subscriptions → Request URL** に貼り付けます：

```
https://xxxx.ngrok-free.app/slack/events
```

## 機能

- `@AI分身` でメンションすると返答
- DMにも対応
- スレッド内の会話を記憶（最大20往復）
- 署名検証でセキュリティ確保

## ファイル構成

```
ai-slack-bot/
├── server.js       ← Bot本体
├── .env            ← APIキー（要設定）
├── .env.example    ← .envのテンプレート
├── package.json
├── setup.sh        ← セットアップスクリプト
└── README.md
```

## カスタマイズ

`.env` の `BOT_PERSONA` を変えると分身の性格が変わります。

```
BOT_PERSONA=あなたは陽気なエンジニアです。技術的な質問が得意で...
```
