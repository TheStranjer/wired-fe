/**
 * The recipients of a draft as they are sent (WFE-476): a draft's `to` goes
 * out only where the account's backend has explicit addressing, and never as
 * an empty list.
 */

import type { NewStatus } from '../api/endpoints/statusWrite';

/** {@link to} as the create sends it: none unless {@link explicitAddressing} and the list has entries. */
export function addressed(
  to: readonly string[] | undefined,
  explicitAddressing: boolean,
): Pick<NewStatus, 'to'> {
  return explicitAddressing && to !== undefined && to.length > 0 ? { to } : {};
}
