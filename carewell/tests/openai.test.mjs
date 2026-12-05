import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createConversationHandler } from '../openai/conversation.mjs'

test('uses a bounded structured request and returns only supported classifications', async () => {
  let upstream
  const handle = createConversationHandler({
    apiKey: 'test-key',
    origin: 'https://carewell.example',
    fetcher: async (_, options) => {
      upstream = JSON.parse(options.body)
      assert.equal(options.headers.authorization, 'Bearer test-key')
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({
          topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [],
        }) }] }],
      })
    },
  })
  const response = await handle(new Request('https://carewell.example/api/conversation', {
    method: 'POST',
    headers: { origin: 'https://carewell.example', 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'My sleep was interrupted.' }], history: ['A fictional prior entry.'] }),
  }))
  assert.equal(response.status, 200)
  assert.equal(upstream.store, false)
  assert.equal(upstream.text.format.strict, true)
  assert.equal(upstream.input.includes('A fictional prior entry.'), true)
  assert.deepEqual(await response.json(), { topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [] })
})

test('rejects another browser origin and excessive input before reaching OpenAI', async () => {
  const handle = createConversationHandler({ apiKey: 'test-key', origin: 'https://carewell.example', fetcher: () => assert.fail('unexpected upstream request') })
  const request = (origin, content) => handle(new Request('https://carewell.example/api/conversation', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content }] }),
  }))
  assert.equal((await request('https://elsewhere.example', 'Hello')).status, 403)
  assert.equal((await request('https://carewell.example', 'x'.repeat(1_501))).status, 400)
})
