/**
 * The type of the context's Matrix presence setter (WFE-378), apart from
 * ./types so that file stays within its size limit.
 */
import type { PresenceUpdate } from '../api/matrix/presence';

/**
 * Sets an account's Matrix presence and keeps the sync loop there (the app
 * builds it). Resolves to null when it was set, else the message to show.
 */
export type PresenceSetter = (
  accountKey: string,
  update: Omit<PresenceUpdate, 'userId'>,
) => Promise<string | null>;
