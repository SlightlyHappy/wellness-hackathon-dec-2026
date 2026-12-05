// Voice for the check-in: ElevenLabs Scribe (speech to text) and Flash (text to speech).
// The browser never sees the API key. Without ELEVENLABS_API_KEY the client hides the mic.
// Env: ELEVENLABS_API_KEY (required), ELEVENLABS_VOICE_ID (optional), VOICE_ORIGIN (optional).

const DEFAULT_VOICE = 'Xb7hH8MSUJpSbSDYk0k2'; // Alice — clear British English
const TTS_MODEL = 'eleven_flash_v2_5';
const STT_MODEL = 'scribe_v1';
const MAX_TTS_CHARS = 1200;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function createVoiceHandler({ apiKey, voiceId = DEFAULT_VOICE, origin, fetcher = fetch } = {}) {
  return async function voice(request) {
    const url = new URL(request.url);
    if (request.method === 'GET') return json({ enabled: Boolean(apiKey) });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    if (!apiKey) return json({ error: 'voice_unavailable' }, 503);
    if (request.headers.get('origin') !== (origin ?? url.origin)) {
      return json({ error: 'origin_not_allowed' }, 403);
    }

    const kind = url.searchParams.get('kind');
    if (kind === 'tts') {
      const data = await request.json().catch(() => null);
      const text = typeof data?.text === 'string' ? data.text.trim().slice(0, MAX_TTS_CHARS) : '';
      if (!text) return json({ error: 'invalid_text' }, 400);
      const upstream = await fetcher(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            accept: 'audio/mpeg',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            text,
            model_id: TTS_MODEL,
            voice_settings: { stability: 0.5, similarity_boost: 0.75, use_speaker_boost: true },
          }),
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!upstream.ok) {
        await upstream.body?.cancel?.();
        return json({ error: 'tts_unavailable' }, 502);
      }
      return new Response(upstream.body, {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
      });
    }

    if (kind === 'stt') {
      const form = await request.formData().catch(() => null);
      const file = form?.get('file');
      if (!(file instanceof Blob) || !file.size || file.size > MAX_AUDIO_BYTES) {
        return json({ error: 'invalid_audio' }, 400);
      }
      const upload = new FormData();
      upload.append('file', file, file.name || 'note.webm');
      upload.append('model_id', STT_MODEL);
      const upstream = await fetcher('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: { 'xi-api-key': apiKey },
        body: upload,
        signal: AbortSignal.timeout(30_000),
      });
      if (!upstream.ok) return json({ error: 'stt_unavailable' }, 502);
      const result = await upstream.json().catch(() => null);
      const text = typeof result?.text === 'string' ? result.text.trim().slice(0, 2000) : '';
      return json({ text });
    }

    return json({ error: 'unknown_kind' }, 400);
  };
}

export function configuredVoiceHandler(env = process.env) {
  return createVoiceHandler({
    apiKey: env.ELEVENLABS_API_KEY,
    voiceId: env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE,
    origin: env.VOICE_ORIGIN || undefined,
  });
}

export default {
  fetch(request) {
    return configuredVoiceHandler()(request);
  },
};
