/**
 * ローカル開発用簡易HTTPサーバー
 * - 静的ファイル (index.html, css, js) の配信
 * - Netlify Function (/api/analyze, /api/config) のエミュレーション
 * - .env の自動読み込み
 *
 * 実行コマンド: node server.js または npm start
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

// 1. .env の読み込み (Node 20.6+ の process.loadEnvFile または手動パース)
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;

  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envPath);
      console.log('✔ .env ファイルを読み込みました (Node process.loadEnvFile)');
      return;
    } catch (e) {
      // フォールバック
    }
  }

  try {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split(/\r?\n/).forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (key) {
          process.env[key] = val;
        }
      }
    });
    console.log('✔ .env ファイルを手動解析して環境変数へロードしました');
  } catch (err) {
    console.warn('⚠ .env ファイルの読み込みに失敗しました:', err.message);
  }
}

loadEnv();

// Netlify Function ハンドラーを読み込み
const analyzeHandler = require('./netlify/functions/analyze').handler;
const configHandler = require('./netlify/functions/config').handler;

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  // CORSヘッダー
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Netlify Function: /api/config または /.netlify/functions/config
  if (pathname === '/api/config' || pathname === '/.netlify/functions/config') {
    try {
      const event = {
        httpMethod: req.method,
        headers: req.headers
      };
      const result = await configHandler(event, {});
      res.writeHead(result.statusCode || 200, result.headers || { 'Content-Type': 'application/json' });
      res.end(result.body || '');
    } catch (err) {
      console.error('Server error invoking config function:', err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Netlify Function: /api/analyze または /.netlify/functions/analyze
  if (pathname === '/api/analyze' || pathname === '/.netlify/functions/analyze') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const event = {
          httpMethod: req.method,
          headers: req.headers,
          body: body
        };
        const result = await analyzeHandler(event, {});
        res.writeHead(result.statusCode || 200, result.headers || { 'Content-Type': 'application/json' });
        res.end(result.body || '');
      } catch (err) {
        console.error('Server error invoking analyze function:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 静的ファイル配信
  let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath).toLowerCase();

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 PriceChecker ローカル開発サーバーが起動しました`);
  console.log(`👉 http://localhost:${PORT}`);
  console.log(`🔐 Supabase設定とGemini APIキーを .env から安全にロードしました`);
  console.log(`=======================================================`);
});
