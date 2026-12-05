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
          topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted', 'unplanned_work_impact'], safetyFlags: [],
          acknowledgement: 'That sounds tiring.',
          question: 'How often were you up this week?',
          ready: false, historyIndex: 0, careSummary: '', impactSummary: '', occurredOn: '2026-12-05',
          workChangeEvidence: 'falling asleep at work',
        }) }] }],
      })
    },
  })
  const response = await handle(new Request('https://carewell.example/api/conversation', {
    method: 'POST',
    headers: { origin: 'https://carewell.example', 'content-type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'My sleep was interrupted last night and I keep falling asleep at work.' }],
      history: [{ excerpt: 'A fictional prior entry.', occurredOn: '2026-12-04', loggedOn: '2026-12-05' }],
      profile: { name: 'Sam', context: 'I care for my father.' },
      today: '2026-12-05',
    }),
  }))
  assert.equal(response.status, 200)
  assert.equal(upstream.store, false)
  assert.equal(upstream.text.format.strict, true)
  assert.equal(upstream.input.includes('A fictional prior entry.'), true)
  assert.equal(JSON.parse(upstream.input).history[0].occurredOn, '2026-12-04')
  assert.equal(JSON.parse(upstream.input).profile.name, 'Sam')
  assert.deepEqual(await response.json(), {
    topic: 'sleep', medicalRequest: false, factors: ['sleep_disrupted'], safetyFlags: [],
    acknowledgement: 'That sounds tiring.', question: 'How often were you up this week?',
    ready: false, historyIndex: 0, careSummary: '', impactSummary: '', occurredOn: '2026-12-04',
  })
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
