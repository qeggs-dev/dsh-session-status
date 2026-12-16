---
name: dsh-session-status
description: Install and verify the dsh-session-status DSH Web plugin that animates sidebar session rows for model output, file tools, CUA, tool calls, pending approval and the unread-completion green dot.
---

# dsh-session-status installer

## Install

1. Keep this skill bundle unpacked where the Agent can read it.
2. Locate its `plugin/dsh-session-status-0.1.0.tgz` file and call `plugin_manager` with `action: install_bundle` and the tgz absolute path as `target`.
3. Refresh the DSH page. For a directory checkout, call `install_bundle` with the checkout directory instead.
4. There are no dependencies to install, no config, no model tools and no credentials. Compatible with DeepSeek Harness 0.3.0-rc.2+ in the 0.3 series.

## Verify

1. In the sidebar, a running session row should show translucent pale-blue gradient ripple flowing left to right while the model is outputting, pale-green translucent ripples oscillating back and forth for file tools, a pale-purple card with a rotating edge for CUA, a pale-magenta translucent ripple with a rotating edge for other tools, a red ripple with the same rotating edge while only PTC run_code source is executing with no child tool call, a yellow wave with the rotating edge for subagent / subagent_fork dispatch, a deep-blue wave with the rotating edge for command tools such as pwsh and bash, a circular radial sin() opacity ripple from the centre with the same complete orange outline as the other states while an interaction is pending, a colourless deep-red outlined card for an unread failed completion (completionUnread && completionFailed), and a colourless pale-green outlined card while the DSH unread-completion green dot is present.
2. Hover a stateful session row: the native DSH hover card should show a state-name badge with a short model-written description. While that card stays open, trigger another state (e.g. tool -> model) and confirm the name and description update live.
3. Open the Session panel's Subagents section: each subagent activity row should show the same live state colour/animation as that sub-session (for example model ripple while running); existing icon, click, switch and stop controls must keep working. Check idle/blank rows and archived rows have no new decoration and that title/time/click work normally.
4. Toggle light/dark appearance and confirm legibility.
5. Remove the plugin with `plugin_manager` (`remove_bundle`) and confirm no markers or styles remain.
6. If installing the tgz, expect `application: applied` or a next-step instruction from the plugin manager; do not claim success from source files alone.

In a checkout, the source docs are `docs/usage.md`, `docs/design.md`, `docs/boundaries.md`, and `docs/verification.md`. In this skill bundle the same files are under `references/`. The nested plugin tarball contains the plugin checkout docs as well.
