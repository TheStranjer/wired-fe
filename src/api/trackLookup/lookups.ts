/** The services a track lookup asks, in priority order (decision 23). */

import type { Lookup } from './chain';
import { itunesLookup } from './itunes';
import { youtubeLookup } from './youtube';

/** Every lookup, the preferred first. */
export const TRACK_LOOKUPS: readonly Lookup[] = [youtubeLookup, itunesLookup];
