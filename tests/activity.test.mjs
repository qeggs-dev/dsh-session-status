import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ACTIVITY_DEFINITION, ACTIVITY_KEY, ACTIVITY_VERSION, activitySchema,
  applyActivityEvent, createActivityState,
} from '../lib/activity.js'

const state = () => createActivityState()
const names = s => s.active.map(entry => entry.name)

test('initial state and unrelated events keep their identity', () => {
  const a = state()
  assert.deepEqual(a, { active: [], outcome: null })
  assert.equal(applyActivityEvent(a, { type: 'user/message', data: {} }), a)
  assert.equal(applyActivityEvent(a, { type: 'assistant/message', data: {} }), a)
  assert.equal(applyActivityEvent(a, null), a)
})

test('native tool calls add and remove by callId', () => {
  const a = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'c1', name: 'read' } })
  assert.deepEqual(names(a), ['read'])
  const b = applyActivityEvent(a, { type: 'tool/call', data: { callId: 'c2', name: 'grep' } })
  assert.deepEqual(names(b), ['read', 'grep'])
  const c = applyActivityEvent(b, { type: 'tool/result', data: { message: { toolCallId: 'c1' } } })
  assert.deepEqual(names(c), ['grep'])
  assert.equal(applyActivityEvent(a, { type: 'tool/result', data: { message: { toolCallId: 'missing' } } }), a)
})

test('a parent run_code and nested file tool coexist; removing the child keeps the parent', () => {
  let a = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'root', name: 'run_code' } })
  a = applyActivityEvent(a, { type: 'tool/ptc-dispatch-start', data: { subCallId: 'root:ptc:1', name: 'read' } })
  assert.deepEqual(names(a), ['run_code', 'read'])
  a = applyActivityEvent(a, { type: 'tool/ptc-dispatch', data: { subCallId: 'root:ptc:1', name: 'read' } })
  assert.deepEqual(names(a), ['run_code'])
  a = applyActivityEvent(a, { type: 'tool/result', data: { message: { toolCallId: 'root' } } })
  assert.deepEqual(names(a), [])
})

test('turn/end clears in-flight tools and records the outcome; turn/start clears it', () => {
  let a = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'c', name: 'cua' } })
  a = applyActivityEvent(a, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  assert.deepEqual(a, { active: [], outcome: 'completed' })
  assert.equal(applyActivityEvent(a, { type: 'turn/end', data: { reason: { kind: 'completed' } } }), a)
  const b = applyActivityEvent(a, { type: 'turn/start', data: { turn: 2 } })
  assert.deepEqual(b, { active: [], outcome: null })
})

test('stateSchema accepts the JSON shape and rejects malformed values', () => {
  const valid = state()
  assert.equal(activitySchema.parse(valid), valid)
  assert.throws(() => activitySchema.parse({ active: 'x', outcome: null }), /active/)
  assert.throws(() => activitySchema.parse({ active: [], outcome: 3 }), /outcome/)
  assert.throws(() => activitySchema.parse({ active: [{ id: 'a' }], outcome: null }), /active tool/)
})

test('definition is wired as a summary-visible projection', () => {
  assert.equal(ACTIVITY_DEFINITION.key, ACTIVITY_KEY)
  assert.equal(ACTIVITY_DEFINITION.stateVersion, ACTIVITY_VERSION)
  assert.equal(ACTIVITY_DEFINITION.wire.summary, undefined) // omitted means true
  const s = createActivityState()
  assert.equal(ACTIVITY_DEFINITION.wire.view(s), s)
  assert.deepEqual(ACTIVITY_DEFINITION.init(), createActivityState())
})
