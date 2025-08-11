/**
 * AnalysisService: manages a single Stockfish Web Worker instance with debounced analyze calls,
 * cancellation of stale requests, and normalized evaluation output compatible with EvaluationBar.
 *
 * CRA-compatible worker import path: new Worker(new URL('../workers/stockfish.worker.js', import.meta.url))
 */
export class AnalysisService {
  constructor({ depth = 15, debounceMs = 400 } = {}) {
    this.depth = depth;
    this.debounceMs = debounceMs;
    this.worker = null;
    this.timer = null;
    this.reqSeq = 0;
    this.listeners = new Set();
    this.ready = false;

    try {
      // CRA Webpack 5 worker pattern
      this.worker = new Worker(new URL('../workers/stockfish.worker.js', import.meta.url), {
        type: 'module'
      });
    } catch (e) {
      // Fallback non-module worker
      this.worker = new Worker(new URL('../workers/stockfish.worker.js', import.meta.url));
    }

    this.worker.onmessage = (e) => this._handleWorkerMessage(e.data);
    this._emit({ type: 'status', status: 'initializing' });
  }

  on(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
    try {
      this.worker && this.worker.postMessage({ type: 'terminate' });
    } catch (e) {
      // ignore
    }
    this.listeners.clear();
  }

  analyzeFen(fen, depth = this.depth) {
    if (!fen) return;
    if (this.timer) clearTimeout(this.timer);
    const reqId = ++this.reqSeq;
    this.timer = setTimeout(() => {
      try {
        this.worker.postMessage({ type: 'stop' });
        this.worker.postMessage({ type: 'analyze', fen, depth });
        this._emit({ type: 'start', fen, depth, reqId });
      } catch (e) {
        this._emit({ type: 'error', error: e });
      }
    }, this.debounceMs);
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    try {
      this.worker.postMessage({ type: 'stop' });
    } catch (e) {
      // ignore
    }
  }

  _emit(evt) {
    this.listeners.forEach((fn) => {
      try { fn(evt); } catch (e) { /* ignore listener errors */ }
    });
  }

  _normalizeEval(info) {
    return normalizeEvaluation(info);
  }

  _handleWorkerMessage(msg) {
    if (!msg) return;
    if (msg.type === 'status') {
      if (msg.message === 'ready') this.ready = true;
      this._emit({ type: 'status', status: msg.message });
      return;
    }
    if (msg.type === 'info') {
      const norm = this._normalizeEval(msg.info);
      this._emit({ type: 'info', info: msg.info, evaluation: norm });
      return;
    }
    if (msg.type === 'result') {
      const norm = this._normalizeEval(msg.info);
      this._emit({ type: 'result', bestmove: msg.bestmove, info: msg.info, evaluation: norm });
      return;
    }
    if (msg.type === 'error') {
      this._emit({ type: 'error', error: msg });
      return;
    }
    // raw lines for debugging
    if (msg.type === 'raw') {
      this._emit({ type: 'raw', data: msg.data });
    }
  }
}

export function createAnalysisService(opts) {
  return new AnalysisService(opts);
}

// Exported for unit tests
export function normalizeEvaluation(info) {
  // input: { cp?: number, mate?: number }
  if (!info) return { raw: 0, display: '+0.0', normalized: 0.5 };
  if (typeof info.mate === 'number') {
    const m = info.mate;
    const display = m > 0 ? `Mate in ${m}` : `Mated in ${Math.abs(m)}`;
    // normalize mate: white mate -> 1.0, black mate -> 0.0
    const normalized = m > 0 ? 1.0 : 0.0;
    return { raw: m, display, normalized };
  }
  const cp = typeof info.cp === 'number' ? info.cp : 0;
  const pawns = cp / 100.0;
  const clamped = Math.max(-10, Math.min(10, pawns));
  const normalized = (clamped + 10) / 20; // 0..1
  const display = pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
  return { raw: pawns, display, normalized };
}
