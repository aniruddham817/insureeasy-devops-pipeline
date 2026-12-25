'use strict';

/**
 * InsureEasy - a tiny insurance quote service.
 * Plain Node.js http server, zero runtime dependencies, so the Docker
 * image stays small and there is nothing to `npm install` in CI.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { PLANS, calculateQuote } = require('./quote');

const PORT = Number(process.env.PORT || 3000);
const INDEX_HTML = fs.readFileSync(
  path.join(__dirname, '..', 'public', 'index.html'),
  'utf8'
);

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 16 * 1024) {
        reject(Object.assign(new Error('request body too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('body must be valid JSON'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(INDEX_HTML);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { status: 'ok', service: 'insureeasy', uptimeSeconds: Math.round(process.uptime()) });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/plans') {
      sendJson(res, 200, {
        plans: Object.entries(PLANS).map(([id, plan]) => ({ id, label: plan.label })),
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/quote') {
      const body = await readJsonBody(req);
      sendJson(res, 200, calculateQuote(body));
      return;
    }

    sendJson(res, 404, { error: 'not found' });
  } catch (err) {
    sendJson(res, err.statusCode || 500, {
      error: err.message || 'internal server error',
      ...(err.details ? { details: err.details } : {}),
    });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`InsureEasy listening on http://0.0.0.0:${PORT}`);
  });
}

module.exports = server;
