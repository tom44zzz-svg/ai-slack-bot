#!/bin/bash
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# AI分身 Slack Bot セットアップスクリプト
# 使い方: bash setup.sh
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RESET='\033[0m'

echo ""
echo -e "${CYAN}╔══════════════════════════════════╗${RESET}"
echo -e "${CYAN}║   AI分身 Slack Bot セットアップ   ║${RESET}"
echo -e "${CYAN}╚══════════════════════════════════╝${RESET}"
echo ""

# Node.js チェック
if ! command -v node &> /dev/null; then
  echo "❌ Node.js が見つかりません。https://nodejs.org からインストールしてください。"
  exit 1
fi
echo -e "${GREEN}✅ Node.js $(node -v) を確認しました${RESET}"

# npm install
echo ""
echo "📦 パッケージをインストール中..."
npm install
echo -e "${GREEN}✅ インストール完了${RESET}"

# .env 作成
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo ""
  echo -e "${YELLOW}⚙️  .env ファイルを作成しました。APIキーを入力してください。${RESET}"
  echo ""

  read -p "  SLACK_BOT_TOKEN（xoxb-...）: " slack_token
  read -p "  SLACK_SIGNING_SECRET:         " signing_secret
  read -p "  ANTHROPIC_API_KEY（sk-ant-...）: " anthropic_key

  # .env に書き込む
  sed -i.bak "s|SLACK_BOT_TOKEN=.*|SLACK_BOT_TOKEN=${slack_token}|" .env
  sed -i.bak "s|SLACK_SIGNING_SECRET=.*|SLACK_SIGNING_SECRET=${signing_secret}|" .env
  sed -i.bak "s|ANTHROPIC_API_KEY=.*|ANTHROPIC_API_KEY=${anthropic_key}|" .env
  rm -f .env.bak

  echo ""
  echo -e "${GREEN}✅ .env に保存しました${RESET}"
else
  echo -e "${GREEN}✅ .env はすでに存在します（スキップ）${RESET}"
fi

# ngrok チェック
echo ""
if command -v ngrok &> /dev/null; then
  echo -e "${GREEN}✅ ngrok が見つかりました${RESET}"
else
  echo -e "${YELLOW}⚠️  ngrok が見つかりません。別途インストールしてください。${RESET}"
  echo "   → https://ngrok.com/download"
fi

echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
echo -e "${GREEN}🎉 セットアップ完了！${RESET}"
echo ""
echo "  起動手順:"
echo "  1. npm start            ← サーバーを起動"
echo "  2. ngrok http 3000      ← 別ターミナルで実行"
echo "  3. 表示されたURLを Slack の Event Subscriptions に貼る"
echo "     例: https://xxxx.ngrok-free.app/slack/events"
echo ""
echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
