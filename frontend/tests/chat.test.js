import test from 'node:test'
import assert from 'node:assert/strict'
import { streamChat } from '../src/api/index.js'

function mockStream(t, text) {
  const bytes = new TextEncoder().encode(text)
  t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })))
}

test('reassembles split JSON and UTF-8 bytes and finishes once', async (t) => {
  mockStream(t, 'data: {"chunk":"Hello"}\r\n\r\ndata: {"chunk":" 🚀"}\n\ndata: {"done":true}\n\n')
  const events = []
  await streamChat('id', 'test', [], text => events.push(text), failed => events.push(failed))
  assert.deepEqual(events, ['Hello', ' 🚀', false])
})

test('flags provider errors so failed replies stay out of chat history', async (t) => {
  mockStream(t, 'data: {"chunk":"Unavailable","error":true}\n\ndata: {"done":true}\n\n')
  let failed
  await streamChat('id', 'test', [], () => {}, value => { failed = value })
  assert.equal(failed, true)
})

test('rejects a truncated stream', async (t) => {
  mockStream(t, 'data: {"chunk":"incomplete"}\n\n')
  await assert.rejects(streamChat('id', 'test', [], () => {}, assert.fail), /Incomplete/)
})
