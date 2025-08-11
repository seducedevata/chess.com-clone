/**
 * OllamaService: minimal client for local Ollama daemon with streaming support.
 * - Uses CRA dev proxy (src/setupProxy.js) to avoid CORS: base '/ollama'
 * - Fallback to direct http://localhost:11434 when not in dev
 */
const DEFAULT_BASE = process.env.REACT_APP_OLLAMA_BASE || '/ollama';
const DEFAULT_MODEL = process.env.REACT_APP_OLLAMA_MODEL || 'llama3';

function getBase() {
  const base = DEFAULT_BASE;
  return base || 'http://localhost:11434';
}

/**
 * Stream chat using Ollama /api/chat
 * params:
 *  - model: string
 *  - messages: [{role:'system'|'user'|'assistant', content: string}]
 *  - options: optional Ollama params (temperature, top_p, num_ctx, etc.)
 * handlers:
 *  - onToken(token: string)
 *  - onDone({content, total_ms, eval_count, eval_duration})
 *  - onError(err)
 *  - signal: AbortSignal for cancellation
 */
export async function streamChat({ model = DEFAULT_MODEL, messages, options = {} }, handlers = {}) {
  const { onToken, onDone, onError, signal } = handlers;
  const body = {
    model,
    messages,
    stream: true,
    options: {
      temperature: 0.4,
      num_ctx: 2048,
      ...options
    }
  };

  const base = getBase();
  const url = base.replace(/\/$/, '') + '/api/chat';

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal
    });
  } catch (e) {
    onError && onError(e);
    return;
  }

  if (!resp.ok || !resp.body) {
    const text = await safeReadText(resp);
    const err = new Error(`Ollama request failed: ${resp.status} ${resp.statusText} ${text || ''}`);
    onError && onError(err);
    return;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buff = '';
  let full = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buff += decoder.decode(value, { stream: true });

      // Ollama streams NDJSON (one JSON object per line)
      let idx;
      while ((idx = buff.indexOf('\n')) !== -1) {
        const line = buff.slice(0, idx).trim();
        buff = buff.slice(idx + 1);
        if (!line) continue;
        try {
          const json = JSON.parse(line);
          if (json.message?.content) {
            const token = json.message.content;
            full += token;
            onToken && onToken(token);
          }
          if (json.done) {
            onDone && onDone({
              content: full,
              total_ms: json.total_duration,
              eval_count: json.eval_count,
              eval_duration: json.eval_duration
            });
          }
        } catch (e) {
          // ignore malformed lines
        }
      }
    }
  } catch (e) {
    if (signal?.aborted) {
      // Swallow abort errors
      return;
    }
    onError && onError(e);
  }
}

async function safeReadText(resp) {
  try { return await resp.text(); } catch { return ''; }
}

/**
 * Compose a chess-aware prompt from context.
 */
export function buildCoachMessages({ fen, pgn, sideToMove, evaluation, bestLine, userQuestion }) {
  const sys = [
    'You are an expert chess coach.',
    'Be concise and practical. Prefer bullet points.',
    'Use algebraic notation (SAN).',
    'If giving lines, keep them short (2-4 plies).',
    'Consider tactics and strategy appropriate to the position.'
  ].join(' ');

  const ctx = [
    `FEN: ${fen}`,
    sideToMove ? `Side to move: ${sideToMove === 'w' ? 'White' : 'Black'}` : null,
    pgn ? `PGN: ${pgn}` : null,
    evaluation ? `Stockfish evaluation: ${evaluation}` : null,
    bestLine ? `Best line (UCI/SAN): ${bestLine}` : null
  ].filter(Boolean).join('\n');

  const user = [
    'Analyze the current position and answer the question.',
    'Provide:',
    '- Key ideas and plan for side to move',
    '- Tactical warnings (traps, forks, mates)',
    '- 2-3 candidate moves with one-sentence justification each',
    '',
    `Question: ${userQuestion}`
  ].join('\n');

  return [
    { role: 'system', content: sys },
    { role: 'user', content: ctx },
    { role: 'user', content: user }
  ];
}
