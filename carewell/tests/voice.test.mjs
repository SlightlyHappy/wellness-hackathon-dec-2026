import assert from 'node:assert/strict';
import test from 'node:test';
import { createVoiceHandler } from '../pwa/api/voice.mjs';

const origin = 'https://carewell.example';
const key = 'test-key';

function post(kind, body) {
  return new Request(`${origin}/api/voice?kind=${kind}`, {
    method: 'POST',
    headers: { origin },
    body,
  });
}

test('voice stays disabled without a key and rejects cross-origin requests', async () => {
  const disabled = createVoiceHandler({ origin });
  assert.deepEqual(await (await disabled(new Request(`${origin}/api/voice`))).json(), { enabled: false });
  assert.equal((await disabled(post('tts', JSON.stringify({ text: 'hi' })))).status, 503);

  const handler = createVoiceHandler({ apiKey: key, origin, fetcher: async () => new Response('{}') });
  const cross = new Request(`${origin}/api/voice?kind=tts`, {
    method: 'POST',
    headers: { origin: 'https://evil.example' },
    body: JSON.stringify({ text: 'hi' }),
  });
  assert.equal((await handler(cross)).status, 403);
});

test('text to speech validates input and streams audio from the configured voice', async () => {
  let seen = null;
  const handler = createVoiceHandler({
    apiKey: key,
    origin,
    fetcher: async (url, options) => {
      seen = { url, body: JSON.parse(options.body), key: options.headers['xi-api-key'] };
      return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    },
  });

  assert.equal((await handler(post('tts', JSON.stringify({ text: '   ' })))).status, 400);

  const response = await handler(post('tts', JSON.stringify({ text: 'Hello there.' })));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'audio/mpeg');
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
  assert.match(seen.url, /text-to-speech\/Xb7hH8MSUJpSbSDYk0k2/);
  assert.equal(seen.body.text, 'Hello there.');
  assert.equal(seen.body.model_id, 'eleven_flash_v2_5');
  assert.equal(seen.key, key);
});

test('speech to text forwards the recording and returns the transcript', async () => {
  let upload = null;
  const handler = createVoiceHandler({
    apiKey: key,
    origin,
    fetcher: async (url, options) => {
      upload = { url, form: options.body };
      return Response.json({ text: '  I was up twice with Dad.  ' });
    },
  });

  const empty = new FormData();
  assert.equal((await handler(post('stt', empty))).status, 400);

  const form = new FormData();
  form.append('file', new Blob(['audio-bytes'], { type: 'audio/webm' }), 'note.webm');
  const response = await handler(post('stt', form));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: 'I was up twice with Dad.' });
  assert.match(upload.url, /speech-to-text$/);
  assert.equal(upload.form.get('model_id'), 'scribe_v1');
  assert.equal(upload.form.get('file').name, 'note.webm');
});
