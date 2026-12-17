import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

function loadClient(extraGlobals = {}) {
  let entry
  const hooks = { refs: [], effects: [] }
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { entry = value } } },
    encodeURIComponent,
    console,
    ...extraGlobals,
  }
  new vm.Script(source, { filename: 'client.js' }).runInNewContext(sandbox)
  assert.ok(entry, 'client module registers through __ModuleLoader__')
  assert.equal(entry.id, '@local/dsh-session-status')
  const mod = entry.factory((id) => {
    assert.equal(id, 'react')
    return {
      createElement: (type, props, ...children) => ({ type, props, children }),
      useRef(initial) { const ref = { current: initial }; hooks.refs.push(ref); return ref },
      useEffect(fn) { hooks.effects.push(fn) },
    }
  })
  mod.__hooks = hooks
  return mod
}

test('client module exposes the slot marker and pure test hooks', () => {
  const mod = loadClient()
  assert.deepEqual(Array.from(mod.inject), ['slots', 'locale', 'sessions', 'uiSession', 'uiSession.sessionStatus'])
  assert.equal(mod.__test.SLOT, 'sidebar.session.row.trailing')
  assert.equal(mod.__test.HOVER_SLOT, 'sidebar.session.row.hover')
  assert.equal(typeof mod.__test.StatusHover, 'function')
  assert.equal(mod.__test.ACTIVITY_KEY, 'dshSessionStatusActivity')
  assert.equal(typeof mod.apply, 'function')
})

test('classification recognises CUA, file, subagent, command and generic tools', () => {
  const { classifyTool } = loadClient().__test
  assert.equal(classifyTool('cua'), 'cua')
  assert.equal(classifyTool('cua_run_code'), 'cua')
  assert.equal(classifyTool('mcp__cua_observe'), 'cua')
  assert.equal(classifyTool('computer-use'), 'cua')
  for (const name of ['read', 'write', 'edit', 'glob', 'grep', 'match_paths', 'apply_patch', 'diff_edit', 'fs_read', 'read_image']) {
    assert.equal(classifyTool(name), 'file', name)
  }
  for (const name of ['subagent', 'subagent_fork']) assert.equal(classifyTool(name), 'subagent', name)
  for (const name of ['bash', 'pwsh', 'powershell', 'sh', 'zsh', 'cmd', 'exec_command', 'run_command', 'terminal_send', 'job_output']) {
    assert.equal(classifyTool(name), 'command', name)
  }
  for (const name of ['run_code', 'session_search', 'developer_console', 'list_agents', 'subagent_access', 'list_subagent_models', 'terminal', 'terminal_open', 'terminal_read', 'terminal_list']) {
    assert.equal(classifyTool(name), 'tool', name)
  }
})

test('active tool priority handles nested PTC calls', () => {
  const { classifyActiveTools } = loadClient().__test
  assert.equal(classifyActiveTools([]), null)
  assert.equal(classifyActiveTools([{ name: 'run_code' }]), 'ptc')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'developer_console' }]), 'tool')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'read' }]), 'file')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'read' }, { name: 'cua' }]), 'cua')
  assert.equal(classifyActiveTools([{ name: 'write' }, { name: 'grep' }]), 'file')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'subagent' }]), 'subagent')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'bash' }]), 'command')
  assert.equal(classifyActiveTools([{ name: 'subagent' }, { name: 'bash' }]), 'subagent')
  assert.equal(classifyActiveTools([{ name: 'read' }, { name: 'bash' }]), 'file')
  assert.equal(classifyActiveTools([{ name: 'bash', background: true }]), 'tool')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'bash', background: true }]), 'tool')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'bash', background: true }, { name: 'read' }]), 'file')
  assert.equal(classifyActiveTools([{ name: 'run_code' }, { name: 'job_output' }]), 'command')
})

test('derived state follows the required visual priority', () => {
  const { deriveSessionState } = loadClient().__test
  const activity = active => ({ active: active.map(name => ({ id: name, name })) })

  assert.equal(deriveSessionState({ running: true, pendingInteraction: null }, activity([])), 'model')
  assert.equal(deriveSessionState({ running: true, pendingInteraction: { kind: 'approval' } }, activity(['cua'])), 'approval')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'read'])), 'file')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'cua_run_code'])), 'cua')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code'])), 'ptc')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'developer_console'])), 'tool')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'subagent'])), 'subagent')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'bash'])), 'command')
  assert.equal(deriveSessionState({ running: true }, { active: [{ id: 'bg', name: 'bash', background: true }] }), 'tool')
  assert.equal(deriveSessionState({ running: true }, activity(['run_code', 'job_output'])), 'command')
  assert.equal(deriveSessionState({ running: true }, null), 'model')
  assert.equal(deriveSessionState({ running: false, completionUnread: true, completionFailed: false }, activity([])), 'complete')
  assert.equal(deriveSessionState({ running: false, completionUnread: true, completionFailed: false }, activity([])), 'complete')
  assert.equal(deriveSessionState({ running: false, completionUnread: true, completionFailed: true }, activity([])), 'error')
  assert.equal(deriveSessionState({ running: false, completionUnread: false, completionFailed: true }, activity([])), null)
  assert.equal(deriveSessionState({ running: false, completionUnread: false }, activity([])), null)
  assert.equal(deriveSessionState({ running: false, completionUnread: false }, activity([])), null)
  assert.equal(deriveSessionState(undefined, undefined), null)
  assert.equal(deriveSessionState({ running: false, pendingInteraction: { kind: 'question' } }, null), 'approval')
})

test('StatusMarker reads both root hooks and emits the marker attribute', () => {
  const mod = loadClient()
  const { StatusMarker, ACTIVITY_KEY, MARKER_ATTR } = mod.__test
  const statusMap = new Map([['s1', { running: true, pendingInteraction: undefined, completionUnread: false, completionFailed: false }]])
  const list = { byId: { s1: { projectionValues: { [ACTIVITY_KEY]: { active: [{ id: 'c1', name: 'read' }] } } } } }
  const props = {
    sessionId: 's1',
    useSessionStatus: selector => selector(statusMap),
    useSessions: selector => selector(list),
    t: key => ({ stateFile: '文件操作中' }[key] ?? key),
  }
  const node = StatusMarker(props)
  assert.equal(node.type, 'span')
  assert.equal(node.props[MARKER_ATTR], 'file')
  assert.equal(node.props['aria-hidden'], 'true')
  assert.equal(node.children.length, 0)
  assert.equal(node.props.style.position, 'absolute')

  // The label lives on the persistent row (aria-description), not inside
  // .rowResting, which the host hides while the row has focus.
  const attrs = {}
  const row = {
    getAttribute: key => Object.prototype.hasOwnProperty.call(attrs, key) ? attrs[key] : null,
    setAttribute: (key, value) => { attrs[key] = String(value) },
    removeAttribute: key => { delete attrs[key] },
    matches: () => true,
  }
  node.props.ref.current = { closest: () => row }
  const cleanup = mod.__hooks.effects.at(-1)()
  assert.equal(attrs['aria-description'], '文件操作中')
  cleanup()
  assert.equal(attrs['aria-description'], undefined)

  const idleProps = {
    sessionId: 's2',
    useSessionStatus: selector => selector(statusMap),
    useSessions: selector => selector({ byId: {} }),
  }
  assert.equal(StatusMarker(idleProps), null)
})

test('styles cover each state and include motion primitives', () => {
  const { CSS, MARKER_ATTR, RIPPLE_CYCLES } = loadClient().__test
  assert.match(CSS, new RegExp('\\[' + MARKER_ATTR + '\\]'))
  for (const state of ['model', 'file', 'cua', 'tool', 'subagent', 'command', 'ptc', 'approval', 'error', 'complete']) {
    assert.match(CSS, new RegExp('data-dsh-session-anim="' + state + '"'))
  }
  for (const animation of ['dss-model-flow', 'dss-file-oscillate', 'dss-tool-wave', 'dss-approval-ripple', 'dss-orbit-spin']) {
    assert.match(CSS, new RegExp('@keyframes ' + animation))
  }
  assert.match(CSS, /background-origin: border-box/)
  assert.match(CSS, /radial-gradient\(circle farthest-side at center/)
  assert.ok(RIPPLE_CYCLES <= 1.5, 'radial wavelength is at least one third of the row width')
  assert.match(CSS, /sin\(var\(--dss-ripple-phase\)/)
  assert.match(CSS, /@property --dss-ripple-phase/)
  assert.doesNotMatch(CSS, /ellipse at center/, 'the approval ripple is circular, not an oval')
  assert.match(CSS, /@property --dss-orbit-angle/)
  assert.match(CSS, /mask-composite: exclude/)
  assert.match(CSS, /prefers-reduced-motion/)
  assert.match(CSS, /--dss-floor: color-mix\(in srgb, var\(--dss-accent\) 2%, transparent\)/) 
  assert.match(CSS, /--dss-model-ripple: color-mix\(in srgb, var\(--dss-blue\) 5%, transparent\)/)
  assert.match(CSS, /--dss-file-ripple-a: color-mix\(in srgb, var\(--dss-green\) 5%, transparent\)/)
  assert.match(CSS, /--dss-tool-ripple: color-mix\(in srgb, var\(--dss-magenta\) 5%, transparent\)/)
  assert.match(CSS, /repeating-linear-gradient\(90deg, transparent 0%, var\(--dss-model-ripple\) 25%, transparent 50%\)/)
  assert.match(CSS, /repeating-linear-gradient\(90deg, transparent 0%, var\(--dss-tool-ripple\) 25%, transparent 50%\)/)
  assert.match(CSS, /background-size: 200% 100%, 100% 100%, 100% 100%/)
  assert.match(CSS, /animation-direction: reverse/)
  assert.match(CSS, /--dss-card-alpha: 10%/)
  assert.match(CSS, /color-mix\(in srgb, color-mix\(in oklch, var\(--dss-blue\) 40%, #fff\) var\(--dss-card-alpha\), transparent\)/)
  assert.match(CSS, /--dss-model-ripple: rgba\(255, 255, 255, \.18\);/) 
  assert.match(CSS, /--dss-file-ripple-a: rgba\(255, 255, 255, \.18\);\n\s+--dss-file-ripple-b: rgba\(255, 255, 255, \.12\);/) 
  assert.match(CSS, /--dss-tool-ripple: rgba\(255, 255, 255, \.17\);/) 
  assert.match(CSS, /--dss-ripple-paint: #fff/)
  assert.match(CSS, /--dss-floor: transparent/)
  assert.match(CSS, /--dss-model-tint: color-mix\(in srgb, var\(--dss-blue\) 80%, transparent\)/)
  assert.doesNotMatch(CSS, /inset 0 0 16px/)
  assert.doesNotMatch(CSS, /backdrop-filter/)
  assert.match(CSS, /linear-gradient\(var\(--dss-floor\), var\(--dss-floor\)\)/)
  assert.match(CSS, /0\.18 \+ 0\.82 \* \(0\.5 \+ 0\.5 \* sin\(var\(--dss-ripple-phase\)/)
  assert.match(CSS, /data-ds-theme-source="dark"/)
  assert.match(CSS, /--dss-glow: color-mix\(in srgb, var\(--dss-accent\) 55%, transparent\)/)
  assert.match(CSS, /\.dsh-session-status-hover \{/)
  assert.match(CSS, /--dsw-alias-hovercard-label-primary/)
  assert.match(CSS, /--dsw-alias-hovercard-label-secondary/)
  assert.match(CSS, /--dss-light-bloom: rgba\(255, 255, 255, \.22\)/)
  assert.match(CSS, /inset 0 0 0 9999px var\(--dss-light-bloom\)/)
  assert.match(CSS, /box-shadow: 0 0 0 1\.5px var\(--dss-orange-line\)/)
  assert.doesNotMatch(CSS, /linear-gradient\(90deg, var\(--dss-orange-line\) 0 1\.5px/)
  assert.doesNotMatch(CSS, /data:image\/svg\+xml/, 'the middle is a translucent gradient ripple, not wavy line texture')
  const reduced = CSS.slice(CSS.indexOf('@media (prefers-reduced-motion'))
  assert.ok(reduced.includes(':has([data-dsh-session-anim="cua"])::before'), 'reduced motion stops the CUA edge rotation')
  assert.ok(reduced.includes(':has([data-dsh-session-anim="tool"])::before'), 'reduced motion stops the tool edge rotation')
  assert.ok(reduced.includes(':has([data-dsh-session-anim="ptc"])::before'), 'reduced motion stops the PTC-source edge rotation')
  assert.ok(reduced.includes(':has([data-dsh-session-anim="subagent"])::before'), 'reduced motion stops the subagent edge rotation')
  assert.ok(reduced.includes(':has([data-dsh-session-anim="command"])::before'), 'reduced motion stops the command edge rotation')
  assert.match(CSS, /--dss-red: light-dark\(#ff3b30, #ff6b6b\)/)
  assert.match(CSS, /--dss-yellow: light-dark\(#eab308, #facc15\)/)
  assert.match(CSS, /--dss-deep-blue: light-dark\(#1d4ed8, #2563eb\)/)
  assert.match(CSS, /--dss-deep-red: light-dark\(#b91c1c, #dc2626\)/)
})

test('StatusHover shows state name and model-written description and follows live state changes', () => {
  const mod = loadClient()
  const { StatusHover, STATE_LABELS, STATE_DESCRIPTION_KEYS, ACTIVITY_KEY } = mod.__test
  let statusMap = new Map([['s1', { running: true, pendingInteraction: undefined }]])
  let sessionList = { byId: { s1: { projectionValues: { [ACTIVITY_KEY]: { active: [{ id: 'c1', name: 'read', description: '检查设计文档', target: 'docs/design.md' }] } } } } }
  let statusSelectors = 0
  let activitySelectors = 0
  const props = {
    sessionId: 's1',
    useSessionStatus: selector => { statusSelectors++; return selector(statusMap) },
    useSessions: selector => { activitySelectors++; return selector(sessionList) },
    t: key => STATE_LABELS.zh[key] ?? key,
  }
  const text = node => typeof node === 'string' ? node : (node?.children ?? []).map(text).join(' ')
  let node = StatusHover(props)
  assert.equal(node.props['data-dsh-session-status-hover'], 'file')
  assert.match(text(node), /正在操作文件/)
  assert.match(text(node), /检查设计文档/)
  assert.ok(statusSelectors > 0 && activitySelectors > 0, 'both reactive roots are subscribed on render')
  // The same open hover card re-renders with fresh selectors; it does not freeze a snapshot.
  statusMap = new Map([['s1', { running: true, pendingInteraction: { kind: 'approval' } }]])
  node = StatusHover(props)
  assert.equal(node.props['data-dsh-session-status-hover'], 'approval')
  assert.match(text(node), /等待审批或互动/)
  assert.match(text(node), /正在等待你确认或补充信息/)
  statusMap = new Map([['s1', { running: true, pendingInteraction: undefined }]])
  sessionList = { byId: { s1: { projectionValues: { [ACTIVITY_KEY]: { active: [] } } } } }
  node = StatusHover(props)
  assert.equal(node.props['data-dsh-session-status-hover'], 'model')
  assert.match(text(node), /模型输出中/)
  assert.match(text(node), /模型正在阅读上下文/)
  // Every state has localized non-empty descriptions in both dictionaries.
  for (const key of Object.values(STATE_DESCRIPTION_KEYS)) {
    assert.ok(STATE_LABELS.zh[key].length > 0 && STATE_LABELS.en[key].length > 0, key)
  }
  statusMap = new Map([['s1', { running: false, completionUnread: false }]])
  assert.equal(StatusHover(props), null)
})

test('hover description priority: review text > file target > tool name > default copy', () => {
  const { hoverDescription, STATE_LABELS, ACTIVITY_KEY } = loadClient().__test
  const props = { t: key => STATE_LABELS.zh[key] ?? key }
  const read = { id: 'c1', name: 'read', target: 'docs/design.md' }
  assert.equal(hoverDescription('file', [{ ...read, description: '检查设计文档' }], props), '检查设计文档')
  assert.equal(hoverDescription('file', [read], props), '正在处理文件：docs/design.md')
  assert.equal(hoverDescription('file', [{ id: 'c1', name: 'read' }], props), '正在调用工具：read')
  assert.equal(hoverDescription('tool', [{ id: 'c2', name: 'developer_console' }], props), '正在调用工具：developer_console')
  assert.equal(hoverDescription('file', [{ id: 'p', name: 'run_code', description: '父调用' }, { ...read, description: '子调用描述' }], props), '子调用描述')
  assert.equal(hoverDescription('model', [], props), STATE_LABELS.zh.stateModelDescription)
  assert.equal(hoverDescription('ptc', [{ id: 'p', name: 'run_code', description: '执行分析脚本' }], props), '执行分析脚本')
  assert.equal(hoverDescription('ptc', [{ id: 'p', name: 'run_code' }], props), '正在调用工具：run_code')
  assert.equal(hoverDescription('subagent', [{ id: 'a', name: 'subagent', description: '委派子任务' }], props), '委派子任务')
  assert.equal(hoverDescription('subagent', [{ id: 'a', name: 'subagent' }], props), '正在调用工具：subagent')
  assert.equal(hoverDescription('command', [{ id: 'b', name: 'pwsh', description: '运行测试' }], props), '运行测试')
  assert.equal(hoverDescription('command', [{ id: 'b', name: 'pwsh' }], props), '正在调用工具：pwsh')
  assert.equal(hoverDescription('tool', [{ id: 'bg', name: 'pwsh', description: '后台启动任务', background: true }], props), '后台启动任务')
  assert.equal(hoverDescription('approval', [], props), STATE_LABELS.zh.stateApprovalDescription)
  assert.equal(hoverDescription('error', [], props), STATE_LABELS.zh.stateErrorDescription)
  assert.equal(hoverDescription('complete', [], props), STATE_LABELS.zh.stateCompleteDescription)
})

test('subagent activity list gets the same live session colours', () => {
  const mod = loadClient()
  const { CSS, syncSubagentActivityRows, installSubagentActivityRowSync, ACTIVITY_KEY, MARKER_ATTR, SUBAGENT_ACTIVITY_SECTION } = mod.__test
  assert.match(CSS, /data-session-panel-activities="subagents"/)
  assert.ok(CSS.includes('[data-activity-row][data-dsh-session-anim="model"]'))
  assert.ok(CSS.includes('[data-activity-row][data-dsh-session-anim="subagent"]::before'), 'subagent activity rows get the animated ring too')
  assert.match(CSS, /data-activity-row\]\[data-dsh-session-anim="approval"\]/)

  const row = (id) => {
    const attrs = { 'data-activity-row': id }
    return {
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null },
      setAttribute(k, v) { attrs[k] = String(v) },
      removeAttribute(k) { delete attrs[k] },
    }
  }
  const rows = [row('child-file'), row('child-model'), row('child-idle')]
  const doc = { querySelectorAll() { return rows }, body: {}, documentElement: {} }
  let statuses = new Map([
    ['child-file', { running: true }],
    ['child-model', { running: false, completionUnread: true, completionFailed: false }],
  ])
  let list = { byId: {
    'child-file': { projectionValues: { [ACTIVITY_KEY]: { active: [{ id: 'c1', name: 'read' }] } } },
  } }
  assert.equal(syncSubagentActivityRows(doc, statuses, list), 2)
  assert.equal(rows[0].getAttribute(MARKER_ATTR), 'file')
  assert.equal(rows[1].getAttribute(MARKER_ATTR), 'complete')
  assert.equal(rows[2].getAttribute(MARKER_ATTR), null)

  statuses = new Map([['child-file', { running: false, completionUnread: true, completionFailed: true }], ['child-model', { running: true }]])
  assert.equal(syncSubagentActivityRows(doc, statuses, list), 2)
  assert.equal(rows[0].getAttribute(MARKER_ATTR), 'error')
  assert.equal(rows[1].getAttribute(MARKER_ATTR), 'model')

  const listeners = new Set()
  const listStore = { getSnapshot: () => list, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) } }
  const statusStore = { getSnapshot: () => statuses, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) } }
  const ctx = { sessions: { list: listStore }, uiSession: { sessionStatus: statusStore } }
  const dispose = installSubagentActivityRowSync(ctx, doc)
  assert.equal(rows[0].getAttribute(MARKER_ATTR), 'error')
  statuses = new Map([['child-file', { running: true }], ['child-model', { running: true }]])
  list = { byId: {} }
  for (const fn of listeners) fn()
  assert.equal(rows[0].getAttribute(MARKER_ATTR), 'model')
  assert.equal(rows[1].getAttribute(MARKER_ATTR), 'model')
  dispose()
  assert.equal(rows[0].getAttribute(MARKER_ATTR), null)
  assert.equal(listeners.size, 0)
})

test('apply installs styles once and registers both row slots', () => {
  const doc = { byId: {}, head: { appendChild(node) { doc.byId[node.id] = node } }, documentElement: {}, getElementById(id) { return doc.byId[id] ?? null }, createElement() { return { id: '', textContent: '', remove() { delete doc.byId[this.id] } } } }
  const mod = loadClient({ document: doc })
  {
    const effects = []
    const locales = []
    const registrations = []
    const ctx = {
      effect(fn) { effects.push(fn()) },
      locale: { register(ns, dictionary) { locales.push({ ns, dictionary }); return () => {} } },
      slots: {
        inject(name, fn) { fn() },
        register(options, component) { registrations.push({ options, component }) },
      },
    }
    mod.apply(ctx)
    assert.equal(doc.byId[mod.__test.STYLE_ID].textContent, mod.__test.CSS)
    assert.equal(locales.length, 1)
    assert.equal(locales[0].ns, mod.__test.NS)
    assert.equal(locales[0].dictionary.zh.stateFile, '正在操作文件')
    assert.equal(locales[0].dictionary.zh.stateFileDescription, '正在读取、搜索或修改文件，为当前任务收集和整理材料。')
    const bySlot = Object.fromEntries(registrations.map(entry => [entry.options.name, entry]))
    assert.equal(bySlot[mod.__test.SLOT].options.id, 'dsh-session-status')
    assert.equal(bySlot[mod.__test.SLOT].options.locale, mod.__test.NS)
    assert.equal(bySlot[mod.__test.SLOT].component, mod.__test.StatusMarker)
    assert.equal(bySlot[mod.__test.HOVER_SLOT].options.id, mod.__test.HOVER_SLOT_ID)
    assert.equal(bySlot[mod.__test.HOVER_SLOT].options.locale, mod.__test.NS)
    assert.equal(bySlot[mod.__test.HOVER_SLOT].component, mod.__test.StatusHover)
    for (const disposer of effects) assert.equal(typeof disposer, 'function')
    for (const disposer of effects) disposer()
    assert.equal(doc.byId[mod.__test.STYLE_ID], undefined)
  }
})
