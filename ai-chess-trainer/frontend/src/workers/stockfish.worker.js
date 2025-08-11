/* Stockfish Web Worker for CRA */
let engine = null;
let ready = false;
let currentRequestId = 0;
let lastInfo = null;

function postStatus(msg) { self.postMessage({ type: "status", message: msg }); }

function ensureEngine() {
  if (engine) return;
  try {
    // Prefer non-worker build inside our worker
    // Files are copied to /public/stockfish by setup step
    try {
      importScripts("/stockfish/stockfish-nnue-16-no-Worker.js");
      if (typeof self.Stockfish === "function") {
        engine = self.Stockfish();
      } else if (typeof self.STOCKFISH === "function") {
        engine = self.STOCKFISH();
      }
    } catch (e1) {
      // Fallback to generic js build
      try {
        importScripts("/stockfish/stockfish-nnue-16.js");
        if (typeof self.Stockfish === "function") {
          engine = self.Stockfish();
        } else if (typeof self.STOCKFISH === "function") {
          engine = self.STOCKFISH();
        }
      } catch (e2) {
        // Final fallback: legacy name (if provided manually)
        importScripts("/stockfish/stockfish.js");
        if (typeof self.STOCKFISH === "function") engine = self.STOCKFISH();
      }
    }

    if (!engine) throw new Error("Engine factory not found after importScripts");

    engine.onmessage = function(e) { handleEngineMessage(e.data || e); };
    postStatus("engine_loaded");
    engine.postMessage("uci");
    engine.postMessage("isready");
  } catch (err) {
    self.postMessage({ type: "error", message: "Failed to load Stockfish", error: String(err) });
  }
}

function handleEngineMessage(text) {
  const line = String(text);
  // forward raw for debugging
  self.postMessage({ type: "raw", data: line });
  if (line.startsWith("readyok")) {
    ready = true;
    postStatus("ready");
  }
  if (line.startsWith("info ")) {
    const info = parseInfo(line);
    if (info) { lastInfo = info; self.postMessage({ type: "info", info }); }
  }
  if (line.startsWith("bestmove")) {
    const parts = line.split(" ");
    const bestmove = parts[1];
    const payload = {
      type: "result",
      bestmove,
      info: lastInfo
    };
    self.postMessage(payload);
  }
}

function parseInfo(line) {
  // Example: info depth 15 seldepth 22 score cp 34 ... pv e2e4 e7e5 ...
  const info = {};
  const toks = line.split(/\s+/);
  for (let i=0; i<toks.length; i++) {
    const t = toks[i];
    if (t === "depth" && toks[i+1]) info.depth = Number(toks[++i]);
    else if (t === "score" && toks[i+1]) {
      const kind = toks[++i];
      if (kind === "cp" && toks[i+1]) info.cp = Number(toks[++i]);
      else if (kind === "mate" && toks[i+1]) info.mate = Number(toks[++i]);
    }
    else if (t === "pv") {
      info.pv = toks.slice(i+1).join(" ");
      break;
    }
  }
  return info;
}

function analyze(req) {
  ensureEngine();
  const id = ++currentRequestId;
  const { fen, depth = 15 } = req;
  if (!engine) {
    self.postMessage({ type: "error", message: "engine_not_loaded" });
    return;
  }
  lastInfo = null;
  engine.postMessage("stop");
  engine.postMessage("ucinewgame");
  engine.postMessage(`position fen ${fen}`);
  engine.postMessage(`go depth ${depth}`);
  self.postMessage({ type: "started", requestId: id });
}

function stop() {
  if (engine) engine.postMessage("stop");
}

self.onmessage = function(ev) {
  const msg = ev.data || {};
  switch (msg.type) {
    case "analyze":
      analyze(msg);
      break;
    case "stop":
      stop();
      break;
    case "terminate":
      try { if (engine) engine.terminate && engine.terminate(); } catch(e){}
      self.close();
      break;
    default:
      // ignore
      break;
  }
};

postStatus("initializing");
