import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { parseEnv } from 'node:util';
import { createConversationHandler } from './conversation.mjs';
import { configuredReportHandler } from '../pwa/api/report.mjs';

const host = '127.0.0.1';
const port = Number(process.env.CAREWELL_PORT ?? 8001);
const origin = `http://${host}:${port}`;
let settings = {};
try {
  settings = parseEnv(await readFile(new URL('../api/.env', import.meta.url), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const apiKey = settings.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const conversation = createConversationHandler({
  origin,
  apiKey,
  model: settings.OPENAI_MODEL || process.env.OPENAI_MODEL,
});
const report = configuredReportHandler(process.env, origin);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/report.html', ['report.html', 'text/html; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ...['style.css', 'report.css'].map((path) => [`/${path}`, [path, 'text/css; charset=utf-8']]),
  ...['app.mjs', 'conversation.mjs', 'storage.mjs', 'tier.mjs', 'sw.js', 'report.mjs', 'report-core.mjs'].map((path) => [`/${path}`, [path, 'text/javascript; charset=utf-8']]),
  ...['icon-192.png', 'icon-512.png'].map((path) => [`/${path}`, [path, 'image/png']]),
]);

async function apiResponse(incoming) {
  if (incoming.method !== 'POST') {
    return conversation(new Request(`${origin}/api/conversation`, { method: incoming.method, headers: incoming.headers }));
  }
  if (incoming.headers.origin !== origin) return new Response(null, { status: 403 });
  const chunks = [];
  let size = 0;
  for await (const chunk of incoming.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 20_000) {
      incoming.resume();
      return Response.json({ error: 'payload_too_large' }, { status: 413 });
    }
    chunks.push(chunk);
  }
  return conversation(new Request(`${origin}/api/conversation`, {
    method: 'POST', headers: incoming.headers, body: Buffer.concat(chunks),
  }));
}

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, origin);
    if (url.pathname === '/api/conversation' || url.pathname === '/api/report') {
      const response = url.pathname === '/api/conversation'
        ? await apiResponse(incoming)
        : await report(new Request(`${origin}/api/report`, {
          method: incoming.method,
          headers: incoming.headers,
          ...(incoming.method === 'POST' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
        }));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const file = files.get(url.pathname);
    if (!file || !['GET', 'HEAD'].includes(incoming.method)) {
      outgoing.writeHead(404).end();
      return;
    }
    const [path, contentType] = file;
    const contents = await readFile(new URL(`../pwa/${path}`, import.meta.url));
    outgoing.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    outgoing.end(incoming.method === 'HEAD' ? undefined : contents);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
}).listen(port, host, () => {
  console.log(`Carewell listening on ${origin} (OpenAI ${apiKey ? 'configured' : 'disabled'})`);
});
