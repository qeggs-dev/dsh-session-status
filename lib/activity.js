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
export const ACTIVITY_VERSION = 2

/** @returns {{active: Array<{id: string, name: string}>}} a fresh empty state. */
export function createActivityState() {
  return { active: [] }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function addTool(state, id, name) {
  if (typeof id !== 'string' || id.length === 0 || typeof name !== 'string' || name.length === 0) return state
  const at = state.active.findIndex(entry => entry.id === id)
  if (at >= 0) {
    if (state.active[at].name === name) return state
    const active = state.active.slice()
    active[at] = { id, name }
    return { active }
  }
  return { active: [...state.active, { id, name }] }
}

function removeTool(state, id) {
  if (typeof id !== 'string' || id.length === 0 || state.active.length === 0) return state
  const active = state.active.filter(entry => entry.id !== id)
  return active.length === state.active.length ? state : { active }
}

/**
 * Pure projection transition. Unrelated events return the same state reference.
 * @param {{active: Array<{id: string, name: string}>}} state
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
      return addTool(state, data.callId, data.name)
    case 'tool/result':
      return removeTool(state, isObject(data.message) ? data.message.toolCallId : undefined)
    case 'tool/ptc-dispatch-start':
      return addTool(state, data.subCallId, data.name)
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
