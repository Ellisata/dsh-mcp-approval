/**
 * Pure host-interface contracts shared by the Host adapter and the policy.
 *
 * Decision shapes for DSH's `tools/pre-execute` waterfall are plain data, so
 * both sides can agree on them without the pure policy module importing the
 * host adapter (or vice versa). No host APIs, Node APIs, or side effects.
 */

export const PRE_EXECUTE_ALLOW = 'allow'
export const PRE_EXECUTE_ASK = 'ask'

/** Whether a pre-execute decision allows the tool call unchanged. */
export function isAllowDecision(decision) {
  return decision !== null && typeof decision === 'object' && decision.kind === PRE_EXECUTE_ALLOW
}
