/**
 * Active tool activity for one Session, carried to the Client as a summary projection.
 *
 * The fold is deliberately small: `tool/call` + `tool/result` for ordinary
 * tools and `tool/ptc-dispatch-start` + `tool/ptc-dispatch` for sub-calls
 * made from run_code. Running, pending-input and unread-completion state all
 * come from the official Session status table, not from this projection.
 */

/** Key used in the Session summary and by the Client's useSessions selector. */
export const ACTIVITY_KEY = 'dshSessionStatusActivity'
/** Bump when the fold or its state shape changes. */
export const ACTIVITY_VERSION = 4

const MAX_DESCRIPTION_CHARS = 280
const MAX_TARGET_CHARS = 240

/** @returns {{active: Array<{id: string, name: string, description?: string, target?: string, background?: boolean}>}} a fresh empty state. */
export function createActivityState() {
  return { active: [] }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanText(value, max) {
  if (typeof value !== 'string') return undefined
  const text = value.replace(/\s+/g, ' ').trim()
  if (text.length === 0) return undefined
  return text.length > max ? Array.from(text).slice(0, max - 1).join('') + '…' : text
}

function objectFromArguments(value) {
  if (isObject(value)) return value
  if (typeof value !== 'string' || value.length === 0) return undefined
  try {
    const parsed = JSON.parse(value)
    return isObject(parsed) ? parsed : undefined
  } catch (_error) {
    return undefined
  }
}

/** Extract the path a file tool is acting on, without retaining the whole arguments payload. */
function fileTargetFromArguments(args) {
  if (!isObject(args)) return undefined
  for (const key of ['file_path', 'filePath', 'path', 'target_file', 'targetFile', 'file', 'filename', 'filepath']) {
    const target = cleanText(args[key], MAX_TARGET_CHARS)
    if (target !== undefined) return target
  }
  if (Array.isArray(args.paths)) {
    for (const value of args.paths) {
      const target = cleanText(value, MAX_TARGET_CHARS)
      if (target !== undefined) return target
    }
  }
  for (const key of ['input', 'patch']) {
    if (typeof args[key] !== 'string') continue
    const match = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/m.exec(args[key])
    if (match !== null) {
      const target = cleanText(match[1], MAX_TARGET_CHARS)
      if (target !== undefined) return target
    }
  }
  return undefined
}

/** The review-facing description is model-authored JSON in tool arguments; keep only that small field. */
function summaryFromArguments(value) {
  const args = objectFromArguments(value)
  if (args === undefined) return {}
  const description = cleanText(args.description, MAX_DESCRIPTION_CHARS)
  const target = fileTargetFromArguments(args)
  const summary = {}
  if (description !== undefined) summary.description = description
  if (target !== undefined) summary.target = target
  if (args.run_in_background === true || args.runInBackground === true) summary.background = true
  return summary
}

function addTool(state, id, name, args) {
  if (typeof id !== 'string' || id.length === 0 || typeof name !== 'string' || name.length === 0) return state
  const summary = summaryFromArguments(args)
  const at = state.active.findIndex(entry => entry.id === id)
  if (at >= 0) {
    const previous = state.active[at]
    if (previous.name === name && previous.description === summary.description && previous.target === summary.target && previous.background === summary.background) return state
    const active = state.active.slice()
    active[at] = { id, name, ...summary }
    return { active }
  }
  return { active: [...state.active, { id, name, ...summary }] }
}

function removeTool(state, id) {
  if (typeof id !== 'string' || id.length === 0 || state.active.length === 0) return state
  const active = state.active.filter(entry => entry.id !== id)
  return active.length === state.active.length ? state : { active }
}

/**
 * Pure projection transition. Unrelated events return the same state reference.
 * @param {{active: Array<{id: string, name: string, description?: string, target?: string, background?: boolean}>}} state
 * @param {{type: string, data?: Record<string, any>}} event a committed Session event.
 * @returns same state or a new plain-JSON state.
 */
export function applyActivityEvent(state, event) {
  if (!isObject(event) || typeof event.type !== 'string') return state
  const data = isObject(event.data) ? event.data : {}
  switch (event.type) {
    case 'turn/start':
    case 'turn/end':
      return state.active.length === 0 ? state : { active: [] }
    case 'tool/call':
      return addTool(state, data.callId, data.name, data.arguments)
    case 'tool/result':
      return removeTool(state, isObject(data.message) ? data.message.toolCallId : undefined)
    case 'tool/ptc-dispatch-start':
      return addTool(state, data.subCallId, data.name, data.arguments)
    case 'tool/ptc-dispatch':
      return removeTool(state, data.subCallId)
    default:
      return state
  }
}

function assertActivityState(value) {
  if (!isObject(value) || !Array.isArray(value.active)) throw new TypeError('dsh-session-status activity state: active must be an array')
  for (const entry of value.active) {
    if (!isObject(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string') {
      throw new TypeError('dsh-session-status activity state: invalid active tool entry')
    }
    for (const key of ['description', 'target']) {
      if (entry[key] !== undefined && typeof entry[key] !== 'string') {
        throw new TypeError('dsh-session-status activity state: invalid active tool ' + key)
      }
    }
    if (entry.background !== undefined && typeof entry.background !== 'boolean') {
      throw new TypeError('dsh-session-status activity state: invalid active tool background')
    }
  }
  return value
}

/** Minimal Zod-compatible parser: the registry only calls parse(). */
export const activitySchema = { parse: assertActivityState }

export const ACTIVITY_DEFINITION = {
  key: ACTIVITY_KEY,
  stateSchema: activitySchema,
  stateVersion: ACTIVITY_VERSION,
  init: createActivityState,
  apply: applyActivityEvent,
  wire: { viewSchema: activitySchema, view: state => state },
}
