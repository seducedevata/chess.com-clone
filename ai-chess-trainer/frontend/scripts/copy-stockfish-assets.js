/* Copy Stockfish NNUE JS/WASM assets from node_modules to public/stockfish (CRA friendly) */
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const srcDir = path.join(projectRoot, 'node_modules', 'stockfish', 'src');
const destDir = path.join(projectRoot, 'public', 'stockfish');

const candidates = [
  'stockfish-nnue-16-no-Worker.js',
  'stockfish-nnue-16-no-Worker.wasm',
  'stockfish-nnue-16.js',
  'stockfish-nnue-16.wasm'
];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copyIfExists(name) {
  const from = path.join(srcDir, name);
  const to = path.join(destDir, name);
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, to);
    console.log(`[copy-stockfish-assets] Copied ${name}`);
    return true;
  } else {
    console.warn(`[copy-stockfish-assets] Missing ${name} in ${srcDir}`);
    return false;
  }
}

function main() {
  try {
    ensureDir(destDir);
    let copiedAny = false;
    for (const f of candidates) {
      copiedAny = copyIfExists(f) || copiedAny;
    }
    if (!copiedAny) {
      console.error('[copy-stockfish-assets] No Stockfish assets were copied. Check node_modules/stockfish/src contents.');
      process.exitCode = 1;
    } else {
      console.log('[copy-stockfish-assets] Done.');
    }
  } catch (e) {
    console.error('[copy-stockfish-assets] Failed:', e);
    process.exitCode = 1;
  }
}

main();
