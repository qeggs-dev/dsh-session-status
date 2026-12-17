/**
 * @local/dsh-session-status — Client half.
 *
 * Adds one visually hidden, no-layout marker to the official sidebar.session.row.trailing slot
 * for every non-blank Session row. The state comes from the root
 * useSessionStatus hook (running / pending interaction / unread completion)
 * and the Session summary projection dshSessionStatusActivity (live tool
 * names). A single injected stylesheet turns that marker into a tinted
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
    const HOVER_SLOT = 'sidebar.session.row.hover'
    const HOVER_SLOT_ID = 'dsh-session-status-hover'
    const NS = 'dsh-session-status'

    const STATE_LABEL_KEYS = {
      model: 'stateModel', file: 'stateFile', cua: 'stateCua',
      tool: 'stateTool', subagent: 'stateSubagent', command: 'stateCommand', ptc: 'statePtc',
      approval: 'stateApproval', error: 'stateError', complete: 'stateComplete',
    }
    const STATE_DESCRIPTION_KEYS = {
      model: 'stateModelDescription', file: 'stateFileDescription', cua: 'stateCuaDescription',
      tool: 'stateToolDescription', subagent: 'stateSubagentDescription', command: 'stateCommandDescription',
      ptc: 'statePtcDescription', approval: 'stateApprovalDescription',
      error: 'stateErrorDescription', complete: 'stateCompleteDescription',
    }
    const STATE_LABELS = {
      zh: {
        stateModel: '模型输出中', stateFile: '正在操作文件', stateCua: '正在操作电脑',
        stateTool: '正在调用工具', stateSubagent: '正在派发子代理', stateCommand: '正在执行命令',
        statePtc: '正在运行 PTC 代码', stateApproval: '等待审批或互动', stateError: '未读的错误', stateComplete: '任务已完成',
        stateModelDescription: '模型正在阅读上下文、权衡下一步，并组织回复文本。',
        stateFileDescription: '正在读取、搜索或修改文件，为当前任务收集和整理材料。',
        stateCuaDescription: '正在查看屏幕，并通过点击、输入等方式操作电脑。',
        stateToolDescription: '正在调用工具执行任务；接下来会根据返回结果继续推理。',
        stateSubagentDescription: '正在派发子代理执行子任务，等待它返回结果。',
        stateCommandDescription: '正在执行命令，并等待命令输出。',
        stateErrorDescription: '上一次执行出错并停止了会话循环；你还没有读过这次结果。',
        statePtcDescription: '正在运行 PTC 源代码，尚未调用任何工具。',
        stateApprovalDescription: '正在等待你确认或补充信息，收到回应后会继续处理。',
        stateCompleteDescription: '这一轮任务已经完成；会话仍处于未读状态，打开后提醒会消失。',
        stateFileTargetPrefix: '正在处理文件：',
        stateToolNamePrefix: '正在调用工具：',
      },
      en: {
        stateModel: 'Model is generating a response', stateFile: 'File operation in progress',
        stateCua: 'Computer use in progress', stateTool: 'Tool call in progress',
        stateSubagent: 'Dispatching a subagent', stateCommand: 'Running a command',
        statePtc: 'Running PTC code', stateApproval: 'Waiting for approval or interaction',
        stateError: 'Unread error', stateComplete: 'Task completed',
        stateModelDescription: 'The model is reading the context, weighing its next step, and composing a response.',
        stateFileDescription: 'Reading, searching, or editing files to gather and shape what this task needs.',
        stateCuaDescription: 'Looking at the screen and operating the computer with clicks and typing.',
        stateToolDescription: 'Calling a tool to carry out the task; the next step follows from its result.',
        stateSubagentDescription: 'Dispatching a subagent for a delegated task and waiting for its result.',
        stateCommandDescription: 'Running a command and waiting for its output.',
        stateErrorDescription: 'The last run failed and stopped the session loop; you have not read this result yet.',
        statePtcDescription: 'Running PTC source code without an active tool call.',
        stateApprovalDescription: 'Waiting for your confirmation or input before continuing the task.',
        stateCompleteDescription: 'This turn is complete; the conversation is still marked unread and will clear when opened.',
        stateFileTargetPrefix: 'Working on file: ',
        stateToolNamePrefix: 'Calling tool: ',
      },
    }

    function localizedStateText(props, key) {
      const translated = typeof props.t === 'function' ? props.t(key) : undefined
      return typeof translated === 'string' && translated.length > 0 && translated !== key
        ? translated
        : STATE_LABELS.en[key]
    }

    /* File-tool names are drawn from the shipped fs/fs-search packages and the
       PTC SDK names used in Desktop. Prefix rules catch MCP-prefixed variants. */
    const FILE_TOOLS = new Set([
      'read', 'write', 'edit', 'apply_patch', 'diff_edit', 'glob', 'grep',
      'match_paths', 'str_replace_editor', 'create_file', 'read_file',
      'write_file', 'list_dir', 'list_files', 'read_image', 'read_image_region',
      'read_image_delta', 'trash',
    ])

    const SUBAGENT_TOOLS = new Set(['subagent', 'subagent_fork'])
    const COMMAND_TOOLS = new Set([
      'bash', 'pwsh', 'powershell', 'sh', 'zsh', 'fish', 'cmd', 'shell', 'exec',
      'exec_command', 'execute_command', 'run_command', 'run_shell', 'terminal_send',
      'job_output',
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
      if (SUBAGENT_TOOLS.has(normalized)) return 'subagent'
      if (COMMAND_TOOLS.has(normalized)) return 'command'
      return 'tool'
    }

    /** A background command returns immediately, so the Agent is not waiting on it: treat it as a generic tool call. */
    function activeToolKind(entry) {
      const kind = classifyTool(entry && entry.name)
      return kind === 'command' && entry && entry.background === true ? 'tool' : kind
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
      let sawSubagent = false
      let sawCommand = false
      let sawPtc = false
      let sawOtherTool = false
      for (const entry of active) {
        const name = toolName(entry && entry.name)
        const kind = activeToolKind(entry)
        if (kind === 'cua') return 'cua'
        if (kind === 'file') { sawFile = true; continue }
        if (kind === 'subagent') { sawSubagent = true; continue }
        if (kind === 'command') { sawCommand = true; continue }
        if (name === 'run_code') sawPtc = true
        else sawOtherTool = true
      }
      if (sawFile) return 'file'
      if (sawSubagent) return 'subagent'
      if (sawCommand) return 'command'
      if (sawOtherTool) return 'tool'
      return sawPtc ? 'ptc' : null
    }

    /**
     * Map official Session status facts and our activity projection to one
     * of the ten drawn states. Priority:
     * pending interaction > CUA > file tool > subagent > awaited command >
     * other tool (including background commands with run_in_background: true)
     * > PTC source only (run_code with no child tool call) > model output >
     * unread error (failed, unread completion) > unread complete > none.
     */
    function deriveSessionState(status, activity) {
      if (status && status.pendingInteraction) return 'approval'
      if (status && status.running === true) {
        return classifyActiveTools(activity && activity.active) || 'model'
      }
      // Official completionUnread drives the reminder; completionFailed marks the unread error.
      if (status && status.completionUnread === true) return status.completionFailed === true ? 'error' : 'complete'
      return null
    }


    const ROW = '[data-row-key^="session:"]:not([class*="archived"])'
    const MARKER = '[' + MARKER_ATTR + ']'
    const SUBAGENT_ACTIVITY_SECTION = '[data-session-panel-activities="subagents"]'
    const SUBAGENT_ACTIVITY_ROW = SUBAGENT_ACTIVITY_SECTION + ' [data-activity-row][' + MARKER_ATTR + ']'

    function sel(state) {
      return ':is(' + ROW + ':has([' + MARKER_ATTR + '="' + state + '"]), '
        + SUBAGENT_ACTIVITY_SECTION + ' [data-activity-row][' + MARKER_ATTR + '="' + state + '"])'
    }

    const ANY = ':is(' + ROW + ':has(' + MARKER + '), ' + SUBAGENT_ACTIVITY_ROW + ')'
    const RING = ['cua', 'tool', 'subagent', 'command', 'ptc'].map(state =>
      ROW + ':not([class*="dropBefore"]):not([class*="dropAfter"]):has([' + MARKER_ATTR + '="' + state + '"])::before, '
      + SUBAGENT_ACTIVITY_SECTION + ' [data-activity-row][' + MARKER_ATTR + '="' + state + '"]::before').join(', ')
    const DARK_ROOT = ':root:where([data-ds-theme-source="dark"], [data-theme="dark"], [style*="color-scheme: dark"])'
    const DARK_ANY = DARK_ROOT + ' ' + ANY

    /* A radial trigonometric opacity profile: alpha(r, t) = envelope(r) * (1 + sin(phase(t) - k r)) / 2.
       farthest-side radius is half the container width on a wide row; 1.25 cycles means
       wavelength = 0.5W / 1.25 = 0.4W, above the requested one-third-of-width minimum. */
    const RIPPLE_CYCLES = 1.25
    const RIPPLE_OPACITY_FLOOR = 0.18
    function approvalRippleGradient(strength = 1) {
      const stops = []
      const count = 64
      const cycles = RIPPLE_CYCLES
      for (let i = 0; i <= count; i++) {
        const p = i / count
        const angle = (p * Math.PI * 2 * cycles).toFixed(4)
        const peak = (42 * strength * Math.pow(1 - p, 0.8)).toFixed(2)
        const low = RIPPLE_OPACITY_FLOOR.toFixed(2)
        const high = (1 - RIPPLE_OPACITY_FLOOR).toFixed(2)
        const mix = 'color-mix(in srgb, var(--dss-ripple-paint) calc(' + peak + '% * (' + low + ' + ' + high + ' * (0.5 + 0.5 * sin(var(--dss-ripple-phase) - ' + angle + 'rad)))), transparent)'
        stops.push(mix + ' ' + (p * 100).toFixed(2) + '%')
      }
      return 'radial-gradient(circle farthest-side at center, ' + stops.join(', ') + ')'
    }
    const APPROVAL_RIPPLE = approvalRippleGradient(0.10)
    // Dark readability: keep the white-layer peak at 18% so text keeps ~5:1 contrast over the restored translucent base.
    const DARK_WHITE_PEAK = 0.18
    const DARK_APPROVAL_RIPPLE = approvalRippleGradient(DARK_WHITE_PEAK / 0.42)

    const CSS = [
      '/* dsh-session-status: host row animations */',
      '@property --dss-orbit-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }',
      '@property --dss-ripple-phase { syntax: "<angle>"; inherits: false; initial-value: 0deg; }',
      ANY + ' { background-clip: border-box; background-origin: border-box; position: relative; isolation: isolate; --dss-card-alpha: 10%; --dss-light-bloom: rgba(255, 255, 255, .22); --dss-glow: color-mix(in srgb, var(--dss-accent) 55%, transparent); --dss-floor: color-mix(in srgb, var(--dss-accent) 2%, transparent); }',

      /* ---- 模型输出中: a translucent pale-blue ripple flowing left to right + colour + constant outline ---- */
      sel('model') + ' {',
      '  --dss-blue: light-dark(#009ff5, #4cc9ff);',
      '  --dss-accent: var(--dss-blue);',
      '  --dss-model-line: var(--dss-blue);',
      '  --dss-model-ripple: color-mix(in srgb, var(--dss-blue) 5%, transparent);',
      '  --dss-model-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-blue) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-model-line), 0 0 16px -8px var(--dss-blue), inset 0 0 0 9999px var(--dss-light-bloom);',
      '  background-image: repeating-linear-gradient(90deg, transparent 0%, var(--dss-model-ripple) 25%, transparent 50%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-model-tint), var(--dss-model-tint));',
      '  background-size: 200% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 0 0, 0 0;',
      '  animation: dss-model-flow 2.8s linear infinite;',
      '  animation-direction: reverse;',
      '}',
      '@keyframes dss-model-flow {',
      '  from { background-position: 0% 0, 0 0, 0 0; }',
      '  to { background-position: 100% 0, 0 0, 0 0; }',
      '}',

      /* ---- 文件操作: two translucent green ripples oscillating in opposite directions + constant outline ---- */
      sel('file') + ' {',
      '  --dss-green: light-dark(#00c47a, #3fe2ae);',
      '  --dss-accent: var(--dss-green);',
      '  --dss-file-line: var(--dss-green);',
      '  --dss-file-ripple-a: color-mix(in srgb, var(--dss-green) 5%, transparent);',
      '  --dss-file-ripple-b: color-mix(in srgb, var(--dss-green) 3%, transparent);',
      '  --dss-file-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-green) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-file-line), 0 0 16px -8px var(--dss-green), inset 0 0 0 9999px var(--dss-light-bloom);',
      '  background-image: linear-gradient(90deg, transparent 0%, var(--dss-file-ripple-a) 50%, transparent 100%), linear-gradient(90deg, transparent 0%, var(--dss-file-ripple-b) 50%, transparent 100%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-file-tint), var(--dss-file-tint));',
      '  background-size: 54% 100%, 54% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 100% 0, 0 0, 0 0;',
      '  animation: dss-file-oscillate 3.2s ease-in-out infinite;',
      '}',
      '@keyframes dss-file-oscillate {',
      '  0%, 100% { background-position: 0% 0, 100% 0, 0 0, 0 0; }',
      '  50% { background-position: 100% 0, 0% 0, 0 0, 0 0; }',
      '}',

      /* ---- CUA: pale-purple tinted card, outline highlight orbiting its edge ---- */
      sel('cua') + ' {',
      '  --dss-purple: light-dark(#8b3dff, #b392ff);',
      '  --dss-accent: var(--dss-purple);',
      '  --dss-orbit-color: var(--dss-purple);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-purple) 44%, transparent);',
      '  --dss-orbit-duration: 3.8s;',
      '  --dss-purple-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-purple) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: inset 0 0 0 9999px var(--dss-light-bloom);',
      '  position: relative;',
      '  background-image: linear-gradient(var(--dss-purple-tint), var(--dss-purple-tint));',
      '  background-size: 100% 100%;',
      '  background-repeat: no-repeat;',
      '}',

      /* ---- 工具调用: pale-magenta card wave + outline highlight orbiting its edge ---- */
      sel('tool') + ' {',
      '  --dss-magenta: light-dark(#e12ce8, #f07cff);',
      '  --dss-accent: var(--dss-magenta);',
      '  --dss-orbit-color: var(--dss-magenta);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-magenta) 44%, transparent);',
      '  --dss-orbit-duration: 2.8s;',
      '  --dss-tool-ripple: color-mix(in srgb, var(--dss-magenta) 5%, transparent);',
      '  --dss-tool-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-magenta) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: inset 0 0 0 9999px var(--dss-light-bloom);',
      '  position: relative;',
      '  background-image: repeating-linear-gradient(90deg, transparent 0%, var(--dss-tool-ripple) 25%, transparent 50%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-tool-tint), var(--dss-tool-tint));',
      '  background-size: 200% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 0 0, 0 0;',
      '  animation: dss-tool-wave 1.9s linear infinite;',
      '}',
      '@keyframes dss-tool-wave {',
      '  from { background-position: 0% 0, 0 0, 0 0; }',
      '  to { background-position: 100% 0, 0 0, 0 0; }',
      '}',

      /* ---- PTC source only (run_code with no child tool call): red card, otherwise same motion as tool call ---- */
      sel('ptc') + ' {',
      '  --dss-red: light-dark(#ff3b30, #ff6b6b);',
      '  --dss-accent: var(--dss-red);',
      '  --dss-orbit-color: var(--dss-red);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-red) 44%, transparent);',
      '  --dss-orbit-duration: 2.8s;',
      '  --dss-tool-ripple: color-mix(in srgb, var(--dss-red) 5%, transparent);',
      '  --dss-tool-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-red) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: inset 0 0 0 9999px var(--dss-light-bloom);',
      '  position: relative;',
      '  background-image: repeating-linear-gradient(90deg, transparent 0%, var(--dss-tool-ripple) 25%, transparent 50%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-tool-tint), var(--dss-tool-tint));',
      '  background-size: 200% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 0 0, 0 0;',
      '  animation: dss-tool-wave 1.9s linear infinite;',
      '}',


      /* ---- subagent dispatch: yellow card, same wave/orbit motion as tool call ---- */
      sel('subagent') + ' {',
      '  --dss-yellow: light-dark(#eab308, #facc15);',
      '  --dss-accent: var(--dss-yellow);',
      '  --dss-orbit-color: var(--dss-yellow);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-yellow) 44%, transparent);',
      '  --dss-orbit-duration: 2.8s;',
      '  --dss-tool-ripple: color-mix(in srgb, var(--dss-yellow) 5%, transparent);',
      '  --dss-tool-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-yellow) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: inset 0 0 0 9999px var(--dss-light-bloom);',
      '  position: relative;',
      '  background-image: repeating-linear-gradient(90deg, transparent 0%, var(--dss-tool-ripple) 25%, transparent 50%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-tool-tint), var(--dss-tool-tint));',
      '  background-size: 200% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 0 0, 0 0;',
      '  animation: dss-tool-wave 1.9s linear infinite;',
      '}',


      /* ---- command execution: deep-blue card, same wave/orbit motion as tool call ---- */
      sel('command') + ' {',
      '  --dss-deep-blue: light-dark(#1d4ed8, #2563eb);',
      '  --dss-accent: var(--dss-deep-blue);',
      '  --dss-orbit-color: var(--dss-deep-blue);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-deep-blue) 44%, transparent);',
      '  --dss-orbit-duration: 2.8s;',
      '  --dss-tool-ripple: color-mix(in srgb, var(--dss-deep-blue) 5%, transparent);',
      '  --dss-tool-tint: color-mix(in srgb, color-mix(in oklch, var(--dss-deep-blue) 40%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: inset 0 0 0 9999px var(--dss-light-bloom);',
      '  position: relative;',
      '  background-image: repeating-linear-gradient(90deg, transparent 0%, var(--dss-tool-ripple) 25%, transparent 50%), linear-gradient(var(--dss-floor), var(--dss-floor)), linear-gradient(var(--dss-tool-tint), var(--dss-tool-tint));',
      '  background-size: 200% 100%, 100% 100%, 100% 100%;',
      '  background-repeat: no-repeat, no-repeat, no-repeat;',
      '  background-position: 0% 0, 0 0, 0 0;',
      '  animation: dss-tool-wave 1.9s linear infinite;',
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

      /* ---- 等待审批: circular radial sin() opacity ripples expanding from the centre; complete outline like other states ---- */
      sel('approval') + ' {',
      '  --dss-orange: light-dark(#ff7a00, #ffa14a);',
      '  --dss-accent: var(--dss-orange);',
      '  --dss-ripple-paint: var(--dss-orange);',
      '  --dss-orange-line: var(--dss-orange);',
      '  --dss-orange-fill: color-mix(in srgb, color-mix(in oklch, var(--dss-orange) 36%, #fff) var(--dss-card-alpha), transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-orange-line), 0 0 16px -8px var(--dss-orange), inset 0 0 0 9999px var(--dss-light-bloom);',
      '  background-image: ' + APPROVAL_RIPPLE + ', linear-gradient(var(--dss-orange-fill), var(--dss-orange-fill));',
      '  background-size: 100% 100%, 100% 100%;',
      '  background-position: center, center;',
      '  background-repeat: no-repeat;',
      '  animation: dss-approval-ripple 2.8s linear infinite;',
      '}',
      '@keyframes dss-approval-ripple { to { --dss-ripple-phase: 360deg; } }',

      /* ---- 完成任务: colourless card, constant pale-green outline ---- */
      sel('complete') + ' {',
      '  --dss-success: light-dark(#00c853, #62ea96);',
      '  --dss-accent: var(--dss-success);',
      '  --dss-success-line: var(--dss-success);',
      '  box-shadow: 0 0 0 1.5px var(--dss-success-line), 0 0 14px -8px var(--dss-success);',
      '  background-image: none;',
      '  animation: none;',
      '}',

      /* ---- unread error: colourless card, constant deep-red outline ---- */
      sel('error') + ' {',
      '  --dss-deep-red: light-dark(#b91c1c, #dc2626);',
      '  --dss-accent: var(--dss-deep-red);',
      '  --dss-error-line: var(--dss-deep-red);',
      '  box-shadow: 0 0 0 1.5px var(--dss-error-line), 0 0 14px -8px var(--dss-deep-red);',
      '  background-image: none;',
      '  animation: none;',
      '}',

      /* ---- dark theme: 50%-solid fill + white highlight wave, with a pure outer glow (no inner glow/glass) ---- */
      DARK_ANY + ' { --dss-floor: transparent; --dss-glow: color-mix(in srgb, var(--dss-accent) 68%, transparent); }',
      DARK_ROOT + ' ' + sel('model') + ' {',
      '  --dss-model-line: color-mix(in srgb, var(--dss-blue) 78%, #fff);',
      '  --dss-model-ripple: rgba(255, 255, 255, .18);',
      '  --dss-model-tint: color-mix(in srgb, var(--dss-blue) 80%, transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-model-line), 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('file') + ' {',
      '  --dss-file-line: color-mix(in srgb, var(--dss-green) 78%, #fff);',
      '  --dss-file-ripple-a: rgba(255, 255, 255, .18);',
      '  --dss-file-ripple-b: rgba(255, 255, 255, .12);',
      '  --dss-file-tint: color-mix(in srgb, var(--dss-green) 80%, transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-file-line), 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('cua') + ' {',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-purple) 76%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-purple) 44%, transparent);',
      '  --dss-purple-tint: color-mix(in srgb, var(--dss-purple) 80%, transparent);',
      '  box-shadow: 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('tool') + ' {',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-magenta) 78%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-magenta) 44%, transparent);',
      '  --dss-tool-ripple: rgba(255, 255, 255, .17);',
      '  --dss-tool-tint: color-mix(in srgb, var(--dss-magenta) 80%, transparent);',
      '  box-shadow: 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('ptc') + ' {',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-red) 78%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-red) 44%, transparent);',
      '  --dss-tool-ripple: rgba(255, 255, 255, .17);',
      '  --dss-tool-tint: color-mix(in srgb, var(--dss-red) 80%, transparent);',
      '  box-shadow: 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
DARK_ROOT + ' ' + sel('subagent') + ' {',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-yellow) 78%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-yellow) 44%, transparent);',
      '  --dss-tool-ripple: rgba(255, 255, 255, .17);',
      '  --dss-tool-tint: color-mix(in srgb, var(--dss-yellow) 80%, transparent);',
      '  box-shadow: 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('command') + ' {',
      '  --dss-orbit-color: color-mix(in srgb, var(--dss-deep-blue) 78%, #fff);',
      '  --dss-orbit-soft: color-mix(in srgb, var(--dss-deep-blue) 44%, transparent);',
      '  --dss-tool-ripple: rgba(255, 255, 255, .17);',
      '  --dss-tool-tint: color-mix(in srgb, var(--dss-deep-blue) 80%, transparent);',
      '  box-shadow: 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('approval') + ' {',
      '  --dss-ripple-paint: #fff;',
      '  background-image: ' + DARK_APPROVAL_RIPPLE + ', linear-gradient(var(--dss-orange-fill), var(--dss-orange-fill));',
      '  --dss-orange-fill: color-mix(in srgb, var(--dss-orange) 80%, transparent);',
      '  box-shadow: 0 0 0 1.5px var(--dss-orange-line), 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('complete') + ' {',
      '  --dss-success-line: color-mix(in srgb, var(--dss-success) 80%, #fff);',
      '  box-shadow: 0 0 0 1.5px var(--dss-success-line), 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',
      DARK_ROOT + ' ' + sel('error') + ' {',
      '  --dss-error-line: color-mix(in srgb, var(--dss-deep-red) 80%, #fff);',
      '  box-shadow: 0 0 0 1.5px var(--dss-error-line), 0 0 5px var(--dss-glow), 0 0 20px var(--dss-glow);',
      '}',

      /* ---- native Session hover card: state type name + model-written description ---- */
      '.dsh-session-status-hover { display: flex; align-items: flex-start; gap: 7px; padding: 7px 9px 8px; border-radius: 9px; background: color-mix(in srgb, var(--dss-hover-accent) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dss-hover-accent) 32%, transparent); }',
      '.dsh-session-status-hover-dot { flex: none; width: 6px; height: 6px; margin-top: 6px; border-radius: 50%; background: var(--dss-hover-accent); box-shadow: 0 0 7px var(--dss-hover-accent); }',
      '.dsh-session-status-hover-body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }',
      '.dsh-session-status-hover-name { font-size: 12px; line-height: 18px; font-weight: 600; color: var(--dsw-alias-hovercard-label-primary, #f4f4f5); }',
      '.dsh-session-status-hover-desc { font-size: 12px; line-height: 17px; color: var(--dsw-alias-hovercard-label-secondary, #b8b8bd); overflow-wrap: anywhere; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="model"] { --dss-hover-accent: #4cc9ff; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="file"] { --dss-hover-accent: #3fe2ae; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="cua"] { --dss-hover-accent: #b392ff; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="tool"] { --dss-hover-accent: #f07cff; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="subagent"] { --dss-hover-accent: #facc15; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="command"] { --dss-hover-accent: #2563eb; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="ptc"] { --dss-hover-accent: #ff6b6b; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="approval"] { --dss-hover-accent: #ffa14a; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="error"] { --dss-hover-accent: #dc2626; }',
      '.dsh-session-status-hover[data-dsh-session-status-hover="complete"] { --dss-hover-accent: #62ea96; }',

      '@media (prefers-reduced-motion: reduce) {',
      '  ' + ANY + ' { animation: none !important; }',
      '  ' + RING + ' { animation: none !important; }',
      '}',
    ].join('\n')

    function StatusMarker(props) {
      const sessionId = props.sessionId
      const useSessions = props.useSessions
      const useSessionStatus = props.useSessionStatus
      const status = useSessionStatus(snapshot => snapshot.get(sessionId))
      const activity = useSessions(state => state.byId[sessionId]?.projectionValues?.[ACTIVITY_KEY])
      const state = deriveSessionState(status, activity)
      const label = state === null ? null : localizedStateText(props, STATE_LABEL_KEYS[state])
      const ref = React.useRef(null)
      React.useEffect(() => {
        const node = ref.current
        if (node === null || label === null) return undefined
        const row = node.closest('[data-row-key^="session:"]')
        if (row === null || (typeof row.matches === 'function' && !row.matches(ROW))) return undefined
        const previous = row.getAttribute('aria-description')
        row.setAttribute('aria-description', label)
        return () => {
          if (row.getAttribute('aria-description') === label) {
            if (previous === null) row.removeAttribute('aria-description')
            else row.setAttribute('aria-description', previous)
          }
        }
      }, [state, label])
      if (state === null) return null
      return h('span', {
        ref,
        className: 'dsh-session-status-anchor',
        [MARKER_ATTR]: state,
        'aria-hidden': 'true',
        style: {
          position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px',
          overflow: 'hidden', clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)',
          whiteSpace: 'nowrap', border: 0,
        },
      })
    }

    /** Newest active tool responsible for the currently displayed tool state. */
    function activeToolForState(state, active) {
      if (!Array.isArray(active) || active.length === 0) return null
      if (state !== 'cua' && state !== 'file' && state !== 'tool' && state !== 'subagent' && state !== 'command' && state !== 'ptc') return null
      for (let i = active.length - 1; i >= 0; i--) {
        const entry = active[i]
        if (!entry || typeof entry.name !== 'string') continue
        const name = toolName(entry.name)
        if (state === 'ptc') {
          if (name === 'run_code') return entry
          continue
        }
        const kind = activeToolKind(entry)
        if (state === 'tool' ? kind === 'tool' : kind === state) return entry
      }
      return null
    }

    /**
     * Priority for the hover description: model-written review description, then
     * the file path for file tools, then the tool name, then the default copy.
     */
    function hoverDescription(state, active, props) {
      const fallback = localizedStateText(props, STATE_DESCRIPTION_KEYS[state])
      if (state === 'model' || state === 'approval' || state === 'complete' || state === 'error') return fallback
      const tool = activeToolForState(state, active)
      if (tool === null) return fallback
      if (typeof tool.description === 'string' && tool.description.length > 0) return tool.description
      if (state === 'file' && typeof tool.target === 'string' && tool.target.length > 0) {
        return localizedStateText(props, 'stateFileTargetPrefix') + tool.target
      }
      if (typeof tool.name === 'string' && tool.name.length > 0) {
        return localizedStateText(props, 'stateToolNamePrefix') + tool.name
      }
      return fallback
    }

    /**
     * Native Session hover-card section. It subscribes to the same roots as the
     * row marker, so the state name and description re-render while the card
     * remains open whenever the running state or active tool changes.
     */
    function StatusHover(props) {
      const sessionId = props.sessionId
      const status = props.useSessionStatus(snapshot => snapshot.get(sessionId))
      const activity = props.useSessions(state => state.byId[sessionId]?.projectionValues?.[ACTIVITY_KEY])
      const state = deriveSessionState(status, activity)
      if (state === null) return null
      const label = localizedStateText(props, STATE_LABEL_KEYS[state])
      const description = hoverDescription(state, activity && activity.active, props)
      return h('div', {
        className: 'dsh-session-status-hover',
        'data-dsh-session-status-hover': state,
        'aria-live': 'polite',
      },
        h('span', { className: 'dsh-session-status-hover-dot', 'aria-hidden': 'true' }),
        h('div', { className: 'dsh-session-status-hover-body' },
          h('div', { className: 'dsh-session-status-hover-name' }, label),
          h('div', { className: 'dsh-session-status-hover-desc' }, description),
        ),
      )
    }

    function stateFromSnapshots(statuses, sessionList, sessionId) {
      const status = statuses && typeof statuses.get === 'function' ? statuses.get(sessionId) : undefined
      const summary = sessionList && sessionList.byId ? sessionList.byId[sessionId] : undefined
      const activity = summary && summary.projectionValues ? summary.projectionValues[ACTIVITY_KEY] : undefined
      return deriveSessionState(status, activity)
    }

    /** Mirror live Session status/colour state onto the official Session-panel Subagents activity rows. */
    function syncSubagentActivityRows(doc, statuses, sessionList) {
      if (!doc || typeof doc.querySelectorAll !== 'function') return 0
      const rows = Array.from(doc.querySelectorAll(SUBAGENT_ACTIVITY_SECTION + ' [data-activity-row]'))
      let decorated = 0
      for (const row of rows) {
        const id = typeof row.getAttribute === 'function' ? row.getAttribute('data-activity-row') : null
        const state = typeof id === 'string' && id.length > 0 ? stateFromSnapshots(statuses, sessionList, id) : null
        if (state === null) {
          if (typeof row.removeAttribute === 'function' && row.getAttribute(MARKER_ATTR) !== null) row.removeAttribute(MARKER_ATTR)
          continue
        }
        if (row.getAttribute(MARKER_ATTR) !== state) row.setAttribute(MARKER_ATTR, state)
        decorated += 1
      }
      return decorated
    }

    /** Keep subagent list rows in sync with both the live status table and the session-list projection. */
    function installSubagentActivityRowSync(ctx, doc) {
      const listStore = ctx && ctx.sessions && ctx.sessions.list
      const statusStore = ctx && ctx.uiSession && ctx.uiSession.sessionStatus
      if (!listStore || typeof listStore.getSnapshot !== 'function' || typeof listStore.subscribe !== 'function'
        || !statusStore || typeof statusStore.getSnapshot !== 'function' || typeof statusStore.subscribe !== 'function') return () => {}
      let stopped = false
      const sync = () => {
        if (!stopped) syncSubagentActivityRows(doc, statusStore.getSnapshot(), listStore.getSnapshot())
      }
      let observer = null
      if (typeof MutationObserver === 'function' && doc && (doc.body || doc.documentElement)) {
        observer = new MutationObserver(sync)
        observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true })
      }
      const offList = listStore.subscribe(sync)
      const offStatus = statusStore.subscribe(sync)
      sync()
      return () => {
        stopped = true
        if (observer !== null) observer.disconnect()
        if (typeof offList === 'function') offList()
        if (typeof offStatus === 'function') offStatus()
        if (doc && typeof doc.querySelectorAll === 'function') {
          for (const row of Array.from(doc.querySelectorAll('[' + MARKER_ATTR + '][data-activity-row]'))) row.removeAttribute(MARKER_ATTR)
        }
      }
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
      inject: ['slots', 'locale', 'sessions', 'uiSession', 'uiSession.sessionStatus'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, STATE_LABELS), 'dsh-session-status: locale')
        ctx.effect(() => installStyles(document), 'dsh-session-status: styles')
        ctx.effect(() => installSubagentActivityRowSync(ctx, document), 'dsh-session-status: subagent activity rows')
        ctx.slots.inject(SLOT, () => ctx.slots.register({
          name: SLOT,
          id: SLOT_ID,
          order: 400,
          locale: NS,
        }, StatusMarker))
        ctx.slots.inject(HOVER_SLOT, () => ctx.slots.register({
          name: HOVER_SLOT,
          id: HOVER_SLOT_ID,
          order: 400,
          locale: NS,
        }, StatusHover))
      },
      __test: {
        MARKER_ATTR,
        STYLE_ID,
        ACTIVITY_KEY,
        SLOT,
        SLOT_ID,
        HOVER_SLOT,
        HOVER_SLOT_ID,
        SUBAGENT_ACTIVITY_SECTION,
        SUBAGENT_ACTIVITY_ROW,
        NS,
        STATE_DESCRIPTION_KEYS,
        STATE_LABELS,
        RIPPLE_CYCLES,
        RIPPLE_OPACITY_FLOOR,
        APPROVAL_RIPPLE,
        CSS,
        classifyTool,
        classifyActiveTools,
        deriveSessionState,
        activeToolForState,
        hoverDescription,
        stateFromSnapshots,
        syncSubagentActivityRows,
        installSubagentActivityRowSync,
        StatusMarker,
        StatusHover,
        installStyles,
      },
    }
  },
})
