/**
 * SystemPrompt test helper for the DSH versions this plugin supports.
 *
 * DSH 0.4 gives `@deepseek-ai/dsh-system-prompt` a hard `sessionProjections`
 * injection. These suites assemble diagnostics without a Session store, so the
 * helper provides the minimal registration handle `SystemPrompt` reads for
 * admission state, then mounts the real registry with the requested config.
 *
 * @module dsh-prompt-manager/test/helpers/system-prompt
 */

/** Minimal `sessionProjections` provider required by SystemPrompt on DSH 0.4. */
const sessionProjectionsStub = {
  name: 'test-session-projections',
  apply(ctx) {
    ctx.provide('sessionProjections', {
      register() {
        return { stateOf: () => undefined }
      },
    })
  },
}

/**
 * Mount the real SystemPrompt registry after its session-projections prerequisite.
 * @param ctx - fresh Cordis context.
 * @param SystemPrompt - imported `@deepseek-ai/dsh-system-prompt` plugin.
 * @param config - SystemPrompt config used by the test.
 * @returns the pending mount result from `ctx.plugin(SystemPrompt, config)`.
 */
export async function mountSystemPrompt(ctx, SystemPrompt, config) {
  await ctx.plugin(sessionProjectionsStub)
  return ctx.plugin(SystemPrompt, config)
}
