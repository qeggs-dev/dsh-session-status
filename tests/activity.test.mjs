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
  assert.deepEqual(a, { active: [] })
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

test('tool arguments retain the model review description and file target only', () => {
  const a = applyActivityEvent(state(), {
    type: 'tool/call',
    data: { callId: 'c1', name: 'edit', arguments: JSON.stringify({ file_path: 'docs/design.md', description: '  改一下  设计文档  ', old_string: 'secret', new_string: 'other' }) },
  })
  assert.deepEqual(a.active[0], { id: 'c1', name: 'edit', description: '改一下 设计文档', target: 'docs/design.md' })
  assert.equal(JSON.stringify(a).includes('old_string'), false)
  assert.equal(JSON.stringify(a).includes('secret'), false)
  const noDescription = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'c2', name: 'read', arguments: '{"file_path":"README.md"}' } })
  assert.deepEqual(noDescription.active[0], { id: 'c2', name: 'read', target: 'README.md' })
  const malformed = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'c3', name: 'grep', arguments: '{oops' } })
  assert.deepEqual(malformed.active[0], { id: 'c3', name: 'grep' })
})

test('run_in_background is kept as a small boolean so only awaited commands show the command state', () => {
  const bg = applyActivityEvent(state(), {
    type: 'tool/call',
    data: { callId: 'b1', name: 'pwsh', arguments: JSON.stringify({ command: 'Start-Sleep 60', description: '启动后台任务', run_in_background: true }) },
  })
  assert.deepEqual(bg.active[0], { id: 'b1', name: 'pwsh', description: '启动后台任务', background: true })
  assert.equal(JSON.stringify(bg).includes('Start-Sleep'), false)
  const foreground = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'b2', name: 'pwsh', arguments: '{"command":"echo ok","run_in_background":false}' } })
  assert.deepEqual(foreground.active[0], { id: 'b2', name: 'pwsh' })
  const ptc = applyActivityEvent(state(), { type: 'tool/ptc-dispatch-start', data: { subCallId: 'r:ptc:1', name: 'bash', arguments: { command: 'sleep 60', run_in_background: true } } })
  assert.equal(ptc.active[0].background, true)
})

test('PTC dispatch arguments work as an object and apply_patch input yields its first file', () => {
  let a = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'root', name: 'run_code' } })
  a = applyActivityEvent(a, {
    type: 'tool/ptc-dispatch-start',
    data: { subCallId: 'root:ptc:1', name: 'read', arguments: { path: 'src/index.ts', description: '检查入口文件' } },
  })
  assert.deepEqual(a.active[1], { id: 'root:ptc:1', name: 'read', description: '检查入口文件', target: 'src/index.ts' })
  const patch = applyActivityEvent(state(), { type: 'tool/call', data: { callId: 'p', name: 'apply_patch', arguments: '{"input":"*** Begin Patch\\n*** Update File: docs/usage.md\\n*** End Patch"}' } })
  assert.equal(patch.active[0].target, 'docs/usage.md')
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

test('turn boundaries clear in-flight tools; unrelated empty-turn events keep identity', () => {
  const empty = state()
  assert.equal(applyActivityEvent(empty, { type: 'turn/end', data: { reason: { kind: 'completed' } } }), empty)
  assert.equal(applyActivityEvent(empty, { type: 'turn/start', data: { turn: 2 } }), empty)
  let a = applyActivityEvent(empty, { type: 'tool/call', data: { callId: 'c', name: 'cua' } })
  a = applyActivityEvent(a, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  assert.deepEqual(a, { active: [] })
  let b = applyActivityEvent(empty, { type: 'tool/call', data: { callId: 'c', name: 'cua' } })
  b = applyActivityEvent(b, { type: 'turn/start', data: { turn: 2 } })
  assert.deepEqual(b, { active: [] })
})

test('stateSchema accepts the JSON shape and rejects malformed values', () => {
  const valid = state()
  assert.equal(activitySchema.parse(valid), valid)
  assert.throws(() => activitySchema.parse({ active: 'x' }), /active/)
  assert.throws(() => activitySchema.parse({ active: [{ id: 'a' }] }), /active tool/)
  assert.equal(activitySchema.parse({ active: [{ id: 'a', name: 'read', description: 'ok', target: 'x.ts' }] }).active[0].target, 'x.ts')
  assert.throws(() => activitySchema.parse({ active: [{ id: 'a', name: 'read', description: 3 }] }), /description/)
  assert.throws(() => activitySchema.parse({ active: [{ id: 'a', name: 'read', target: 3 }] }), /target/)
  assert.equal(activitySchema.parse({ active: [{ id: 'a', name: 'pwsh', background: true }] }).active[0].background, true)
  assert.throws(() => activitySchema.parse({ active: [{ id: 'a', name: 'pwsh', background: 'yes' }] }), /background/)
})

test('definition is wired as a summary-visible projection', () => {
  assert.equal(ACTIVITY_DEFINITION.key, ACTIVITY_KEY)
  assert.equal(ACTIVITY_DEFINITION.stateVersion, ACTIVITY_VERSION)
  assert.equal(ACTIVITY_DEFINITION.wire.summary, undefined) // omitted means true
  const s = createActivityState()
  assert.equal(ACTIVITY_DEFINITION.wire.view(s), s)
  assert.deepEqual(ACTIVITY_DEFINITION.init(), createActivityState())
})
