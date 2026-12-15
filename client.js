/**
 * @local/dsh-session-status — Client half.
 *
 * Adds one zero-size marker to the official sidebar.session.row.trailing slot
 * for every non-blank Session row. The marker state comes from the root
 * useSessionStatus hook (running / pending interaction) and the Session
 * summary projection dshSessionStatusActivity (live tool names / last turn
 * outcome). A single injected stylesheet turns that marker into a tinted
 * animated card on the host row with :has(); no host component is replaced
 * and no other plugin's DOM is read.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-session-status',
  factory(require) {
    'use strict'

    const React = require('react')
    const h = React.createElement

    const MARKER_ATTR = 'data-dsh-session-anim'
    const STYLE_ID = 'dsh-session-status-styles'
    const ACTIVITY_KEY = 'dshSessionStatusActivity'
    const SLOT = 'sidebar.session.row.trailing'
    const SLOT_ID = 'dsh-session-status'

    /* File-tool names are drawn from the shipped fs/fs-search packages and the
       PTC SDK names used in Desktop. Prefix rules catch MCP-prefixed variants. */
    const FILE_TOOLS = new Set([
      'read', 'write', 'edit', 'apply_patch', 'diff_edit', 'glob', 'grep',
      'match_paths', 'str_replace_editor', 'create_file', 'read_file',
      'write_file', 'list_dir', 'list_files', 'read_image', 'read_image_region',
      'read_image_delta', 'trash',
    ])

    function toolName(name) {
      return typeof name === 'string' ? name.trim().toLowerCase() : ''
    }

    function classifyTool(name) {
      const normalized = toolName(name)
      if (normalized === '') return 'tool'
      if (/^(?:mcp__)?cua(?:$|[_-])/.test(normalized)
        || /(?:^|[_-])computer[_-]?use(?:$|[_-])/.test(normalized)) return 'cua'
      if (FILE_TOOLS.has(normalized)
        || /^(?:fs|file)[_-]/.test(normalized)
        || /^(?:read|write|edit)[_-](?:file|text|image)/.test(normalized)) return 'file'
      return 'tool'
    }

    /**
     * Highest-priority active tool kind. While a run_code parent is active
     * its nested read/cua call can be present too, so checking every active
     * entry (instead of only the newest) is what gives nested work its real
     * colour.
     */
    function classifyActiveTools(active) {
      if (!Array.isArray(active) || active.length === 0) return null
      let sawFile = false
      for (const entry of active) {
        const kind = classifyTool(entry && entry.name)
        if (kind === 'cua') return 'cua'
        if (kind === 'file') sawFile = true
      }
      return sawFile ? 'file' : 'tool'
    }

    /**
     * Map official Session status facts and our activity projection to one
     * of the six drawn states. Priority:
     * pending interaction > CUA > file tool > other tool > model output >
     * last turn completed > none.
     */
    function deriveSessionState(status, activity) {
      if (status && status.pendingInteraction) return 'approval'
      if (status && status.running === true) {
        return classifyActiveTools(activity && activity.active) || 'model'
      }
      if (activity && activity.outcome === 'completed') return 'complete'
      if (status && status.completionUnread === true && status.completionFailed !== true) return 'complete'
      return null
    }

    const BLUE_WAVE_SVG = "<svg xmlns='http://www.w3.org/2000/svg' width='28' height='10' viewBox='0 0 28 10'><path d='M0 5C4 0 10 0 14 5S24 10 28 5' fill='none' stroke='#70aeff' stroke-opacity='.68' stroke-width='1.2'/></svg>"
    const GREEN_WAVE_SVG = "<svg xmlns='http://www.w3.org/2000/svg' width='28' height='10' viewBox='0 0 28 10'><path d='M0 5C4 0 10 0 14 5S24 10 28 5' fill='none' stroke='#54c985' stroke-opacity='.68' stroke-width='1.2'/></svg>"
    const MAGENTA_WAVE_SVG = "<svg xmlns='http://www.w3.org/2000/svg' width='30' height='10' viewBox='0 0 30 10'><path d='M0 5C4 0 11 0 15 5S26 10 30 5' fill='none' stroke='#d868bc' stroke-opacity='.62' stroke-width='1.2'/></svg>"

    function svgUri(svg) {
      return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
    }

    const BLUE_WAVE_URI = svgUri(BLUE_WAVE_SVG)
    const GREEN_WAVE_URI = svgUri(GREEN_WAVE_SVG)
    const MAGENTA_WAVE_URI = svgUri(MAGENTA_WAVE_SVG)

    const ROW = '[data-row-key^="session:"]:not([class*="archived"])'
    const MARKER = '[' + MARKER_ATTR + ']'

    function sel(state) {
      return ROW + ':has([' + MARKER_ATTR + '="' + state + '"])'
    }

    const ANY = ROW + ':has(' + MARKER + ')'
    const RING = ROW + ':not([class*="dropBefore"]):not([class*="dropAfter"]):has([' + MARKER_ATTR + '="cua"])::before, '
      + ROW + ':not([class*="dropBefore"]):not([class*="dropAfter"]):has([' + MARKER_ATTR + '="tool"])::before'

    const CSS = [
      '/* dsh-session-status: host row animations */',
      '@property --dss-orbit-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }',
      '[' + MARKER_ATTR + '] { display: none !important; }',
      ANY + ' { background-clip: border-box; }',

      /* ---- 模型输出中: pale-blue waves flowing left to right + colour + constant outline ---- */
      sel('model') + ' {',
      '  --dss-blue: var(--dsw-alias-state-business-primary, #4b83e8);',
      '  --dss-model-line: color-mix(in srgb, var(--dss-blue) 68%, #fff);',
      '  box-shadow: 0 0 0 1.5px var(--dss-model-line), 0 0 16px -8px var(--dss-blue);',
      '  background-image: linear-gradient(90deg, color-mix(in srgb, var(--dss-blue) 16%, transparent), color-mix(in srgb, var(--dss-blue) 5%, transparent) 72%, transparent), ' + BLUE_WAVE_URI + ', ' + BLUE_WAVE_URI + ';',
      '  background-size: 100% 100%, 28px 10px, 28px 10px;',
      '  background-repeat: no-repeat, repeat-x, repeat-x;',
      '  background-position: 0 0, 0 2px, 14px 14px;',
      '  animation: dss-model-flow 2.9s linear infinite;',
      '}',
      '@keyframes dss-model-flow {',
      '  from { background-position: 0 0, 0 2px, 14px 14px; }',
      '  to { background-position: 0 0, 28px 2px, 42px 14px; }',
      '}',

      /* ---- 文件操作: two pale-green waves oscillating in opposite directions + constant outline ---- */
      sel('file') + ' {',
      '  --dss-green: var(--dsw-alias-state-success-primary, #22c55e);',
      '  --dss-file-line: color-mix(in srgb, var(--dss-green) 64%, #fff);',
      '  box-shadow: 0 0 0 1.5px var(--dss-file-line), 0 0 16px -8px var(--dss-green);',
      '  background-image: linear-gradient(90deg, color-mix(in srgb, var(--dss-green) 17%, transparent), color-mix(in srgb, var(--dss-green) 5%, transparent) 72%, transparent), ' + GREEN_WAVE_URI + ', ' + GREEN_WAVE_URI + ';',
      '  background-size: 100% 100%, 28px 10px, 28px 10px;',
      '  background-repeat: no-repeat, repeat-x, repeat-x;',
      '  background-position: 0 0, 0 2px, 0 14px;',
      '  animation: dss-file-oscillate 2.8s ease-in-out infinite;',
      '}',
      '@keyframes dss-file-oscillate {',
      '  0%, 100% { background-position: 0 0, 0 2px, 0 14px; }',
      '  50% { background-position: 0 0, 14px 2px, -14px 14px; }',
      '}',

      /* ---- CUA: pale-purple tinted card, outline highlight orbiting its edge ---- */
      sel('cua') + ' {',
      '  --dss-purple: var(--dsw-alias-state-done-primary, #7c3aed);',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-purple) 70%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-purple) 30%, transparent);',
      '  --dss-orbit-duration: 3.8s;',
      '  position: relative;',
      '  background-image: linear-gradient(135deg, color-mix(in srgb, var(--dss-purple) 22%, transparent), color-mix(in srgb, var(--dss-purple) 8%, transparent) 58%, transparent);',
      '  background-size: 100% 100%;',
      '  background-repeat: no-repeat;',
      '}',

      /* ---- 工具调用: pale-magenta card wave + outline highlight orbiting its edge ---- */
      sel('tool') + ' {',
      '  --dss-magenta: color-mix(in srgb, var(--dsw-alias-state-error-primary, #ec4899) 45%, var(--dsw-alias-state-done-primary, #a855f7));',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-magenta) 70%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-magenta) 30%, transparent);',
      '  --dss-orbit-duration: 2.8s;',
      '  position: relative;',
      '  background-image: linear-gradient(90deg, color-mix(in srgb, var(--dss-magenta) 18%, transparent), color-mix(in srgb, var(--dss-magenta) 5%, transparent) 70%, transparent), ' + MAGENTA_WAVE_URI + ';',
      '  background-size: 100% 100%, 30px 10px;',
      '  background-repeat: no-repeat, repeat-x;',
      '  background-position: 0 0, 0 14px;',
      '  animation: dss-tool-wave 2s linear infinite;',
      '}',
      '@keyframes dss-tool-wave {',
      '  from { background-position: 0 0, 0 14px; }',
      '  to { background-position: 0 0, 30px 14px; }',
      '}',

      RING + ' {',
      '  content: "";',
      '  position: absolute;',
      '  inset: 0 calc(-1 * var(--dsh-sidebar-paint-inset, 3px));',
      '  border-radius: var(--dsw-radius-md, 12px);',
      '  padding: 1.5px;',
      '  background: conic-gradient(from var(--dss-orbit-angle), transparent 0deg 218deg, var(--dss-orbit-color) 290deg, var(--dss-orbit-color) 338deg, transparent 360deg), linear-gradient(var(--dss-orbit-soft), var(--dss-orbit-soft));',
      '  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
      '  -webkit-mask-composite: xor;',
      '  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
      '  mask-composite: exclude;',
      '  pointer-events: none;',
      '  z-index: 2;',
      '  animation: dss-orbit-spin var(--dss-orbit-duration, 3.2s) linear infinite;',
      '}',
      '@keyframes dss-orbit-spin { to { --dss-orbit-angle: 360deg; } }',

      /* ---- 等待审批: pale-orange ripples expanding from the centre; only fading side strokes ---- */
      sel('approval') + ' {',
      '  --dss-orange: var(--dsw-alias-state-warn-primary, #f59e0b);',
      '  --dss-orange-line: color-mix(in srgb, var(--dss-orange) 58%, #fff);',
      '  --dss-orange-ripple: color-mix(in srgb, var(--dss-orange) 40%, transparent);',
      '  --dss-orange-tint: color-mix(in srgb, var(--dss-orange) 15%, transparent);',
      '  --dss-orange-soft: color-mix(in srgb, var(--dss-orange) 6%, transparent);',
      '  background-image: radial-gradient(ellipse at center, transparent 38%, var(--dss-orange-ripple) 45% 50%, transparent 57%), radial-gradient(ellipse at center, var(--dss-orange-tint) 0 12%, transparent 30%), linear-gradient(90deg, var(--dss-orange-line) 0 1.5px, transparent 26px), linear-gradient(270deg, var(--dss-orange-line) 0 1.5px, transparent 26px), linear-gradient(90deg, var(--dss-orange-soft), transparent 75%);',
      '  background-size: 0% 100%, 0% 100%, 100% 100%, 100% 100%, 100% 100%;',
      '  background-position: center, center, left center, right center, left center;',
      '  background-repeat: no-repeat;',
      '  animation: dss-approval-ripple 2.6s linear infinite;',
      '}',
      '@keyframes dss-approval-ripple {',
      '  0% { background-size: 0% 100%, 0% 100%, 100% 100%, 100% 100%, 100% 100%; }',
      '  100% { background-size: 150% 100%, 150% 100%, 100% 100%, 100% 100%, 100% 100%; }',
      '}',

      /* ---- 完成任务: colourless card, constant pale-green outline ---- */
      sel('complete') + ' {',
      '  --dss-success: var(--dsw-alias-state-success-primary, #22c55e);',
      '  --dss-success-line: color-mix(in srgb, var(--dss-success) 65%, #fff);',
      '  box-shadow: 0 0 0 1.5px var(--dss-success-line), 0 0 14px -8px var(--dss-success);',
      '  background-image: none;',
      '  animation: none;',
      '}',

      '@media (prefers-reduced-motion: reduce) {',
      '  ' + ANY + ' { animation: none !important; }',
      '  ' + RING.replaceAll('::before', '') + '::before { animation: none !important; }',
      '  ' + sel('approval') + ' { background-size: 140% 100%, 140% 100%, 100% 100%, 100% 100%, 100% 100% !important; }',
      '}',
    ].join('\n')

    function StatusMarker(props) {
      const sessionId = props.sessionId
      const useSessions = props.useSessions
      const useSessionStatus = props.useSessionStatus
      const status = useSessionStatus(snapshot => snapshot.get(sessionId))
      const activity = useSessions(state => state.byId[sessionId]?.projectionValues?.[ACTIVITY_KEY])
      const state = deriveSessionState(status, activity)
      if (state === null) return null
      return h('span', {
        className: 'dsh-session-status-anchor',
        [MARKER_ATTR]: state,
        'aria-hidden': 'true',
      })
    }

    function installStyles(doc) {
      let style = doc.getElementById(STYLE_ID)
      if (style === null || style === undefined) {
        style = doc.createElement('style')
        style.id = STYLE_ID
        ;(doc.head || doc.documentElement).appendChild(style)
      }
      style.textContent = CSS
      return function removeStyles() {
        if (style && typeof style.remove === 'function') style.remove()
      }
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => installStyles(document), 'dsh-session-status: styles')
        ctx.slots.inject(SLOT, () => ctx.slots.register({
          name: SLOT,
          id: SLOT_ID,
          order: 400,
        }, StatusMarker))
      },
      __test: {
        MARKER_ATTR,
        STYLE_ID,
        ACTIVITY_KEY,
        SLOT,
        SLOT_ID,
        CSS,
        classifyTool,
        classifyActiveTools,
        deriveSessionState,
        StatusMarker,
        installStyles,
      },
    }
  },
})
