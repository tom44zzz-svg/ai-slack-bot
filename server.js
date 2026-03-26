require('dotenv').config();
const express = require('express');
const crypto  = require('crypto');
const app     = express();

// ── rawBody を保持（署名検証に必要） ──────────────────────────
app.use(express.json({
  verify: (req, _res, buf) => { req.rawBody = buf.toString(); }
}));

// ── Slack リクエスト署名検証 ──────────────────────────────────
function verifySlack(req) {
  const sig = req.headers['x-slack-signature'];
  const ts  = req.headers['x-slack-request-timestamp'];
  if (!sig || !ts) return false;
  // リプレイ攻撃対策：5分以上古いリクエストを拒否
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const base     = `v0:${ts}:${req.rawBody}`;
  const expected = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update(base).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

// ── 重複イベント防止（Slack は同じイベントを複数回送ることがある） ──
const processed = new Set();
setInterval(() => {
  if (processed.size > 1000) processed.clear(); // メモリ肥大を防ぐ
}, 60_000);

// ── 会話履歴（チャンネル/スレッドごとに保持） ─────────────────
const histories = {};
const MAX_HISTORY = 20; // 何往復まで記憶するか

function getHistory(key) {
  if (!histories[key]) histories[key] = [];
  return histories[key];
}

function addHistory(key, role, content) {
  const hist = getHistory(key);
  hist.push({ role, content });
  if (hist.length > MAX_HISTORY * 2) hist.splice(0, 2); // 古いものを削除
}

// ── Slack Events エンドポイント ───────────────────────────────
app.post('/slack/events', async (req, res) => {
  if (!verifySlack(req)) {
    console.warn('[warn] 署名検証失敗');
    return res.sendStatus(403);
  }

  const { type, event, event_id } = req.body;

  // URL 検証（初回設定時）
  if (type === 'url_verification') {
    return res.json({ challenge: req.body.challenge });
  }

  // 重複イベントを無視
  if (processed.has(event_id)) return res.sendStatus(200);
  processed.add(event_id);

  // Bot 自身のメッセージは無視
  if (event?.bot_id || event?.subtype === 'bot_message') return res.sendStatus(200);

  const isMention = event?.type === 'app_mention';
  const isDM      = event?.type === 'message' && event?.channel_type === 'im';

  if (isMention || isDM) {
    res.sendStatus(200);          // Slack に先に 200 を返す（3 秒ルール）
    await handleMessage(event);
  } else {
    res.sendStatus(200);
  }
});

// ── メッセージ処理 ────────────────────────────────────────────
async function handleMessage(event) {
  // メンション文字列（<@UXXXXXX>）を除去してテキストを取得
  const text = (event.text || '').replace(/<@[^>]+>\s*/g, '').trim();
  if (!text) return;

  // スレッド内なら thread_ts、そうでなければ event.ts をキーに履歴管理
  const histKey = `${event.channel}:${event.thread_ts || event.ts}`;
  addHistory(histKey, 'user', text);

  console.log(`[in]  ${event.channel} | ${text}`);

  try {
    const reply = await callClaude(getHistory(histKey));
    addHistory(histKey, 'assistant', reply);
    await postToSlack(event.channel, reply, event.thread_ts || event.ts);
    console.log(`[out] ${event.channel} | ${reply.slice(0, 60)}...`);
  } catch (err) {
    console.error('[error]', err.message);
    await postToSlack(event.channel, '⚠️ エラーが発生しました。しばらくしてからもう一度試してください。', event.thread_ts || event.ts);
  }
}

// ── Claude API 呼び出し ───────────────────────────────────────
async function callClaude(messages) {
  const systemPrompt = process.env.BOT_PERSONA ||
    'あなたはSlack上のAI分身です。チームメンバーのサポートをします。' +
    '質問への回答・タスク整理・情報要約・雑談など何でも対応してください。' +
    'Slackらしい自然な日本語で、簡潔に返答してください。絵文字を適度に使ってOKです。';

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type':    'application/json',
      'x-api-key':       process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model:      'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system:     systemPrompt,
      messages
    })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Claude API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text ?? '（応答を取得できませんでした）';
}

// ── Slack へ投稿 ──────────────────────────────────────────────
async function postToSlack(channel, text, thread_ts) {
  const res = await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
    },
    body: JSON.stringify({ channel, text, thread_ts })
  });

  const data = await res.json();
  if (!data.ok) throw new Error(`Slack API error: ${data.error}`);
}

// ── ヘルスチェック ────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── 起動 ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════╗
  ║  AI分身 Slack Bot 起動しました！  ║
  ║  http://localhost:${PORT}           ║
  ╚══════════════════════════════════╝
  `);
});
