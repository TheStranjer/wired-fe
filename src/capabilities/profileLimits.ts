/**
 * The profile limits of one instance (decision 5): what its documents publish
 * laid over the defaults, which also stand for an instance that publishes none.
 */

import type { InstanceV1 } from '../api/schemas/instanceV1';
import type { InstanceV2 } from '../api/schemas/instanceV2';
import type { ProfileLimits } from '../api/schemas/profileLimits';

/** The limits of an instance that advertises none: Mastodon's. */
export const DEFAULT_PROFILE_LIMITS: ProfileLimits = {
  maxFields: 4,
  nameLength: 255,
  valueLength: 255,
  bioLength: 500,
  displayNameLength: 30,
};

/** The `profileLimits` entry of a Capabilities: absent when neither document publishes any. */
export function derivedProfileLimits(
  v1: InstanceV1 | null,
  v2: InstanceV2 | null,
): { readonly profileLimits?: ProfileLimits } {
  const found = { ...v1?.profileLimits, ...v2?.profileLimits };
  return Object.keys(found).length === 0
    ? {}
    : { profileLimits: { ...DEFAULT_PROFILE_LIMITS, ...found } };
}

/** The limits to hold a profile to; the defaults while the instance is unknown or silent. */
export function profileLimitsOf(
  capabilities: { readonly profileLimits?: ProfileLimits } | null,
): ProfileLimits {
  return capabilities?.profileLimits ?? DEFAULT_PROFILE_LIMITS;
}
