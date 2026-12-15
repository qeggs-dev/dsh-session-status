/** Host half: expose the live tool activity of every Session as a summary projection. */
import { ACTIVITY_DEFINITION } from './lib/activity.js'

/** The projection service is the only Host dependency. */
export const inject = ['sessionProjections']

/** Register the activity fold for the lifetime of this plugin. */
export async function apply(ctx) {
  await ctx.sessionProjections.register(ACTIVITY_DEFINITION)
}
