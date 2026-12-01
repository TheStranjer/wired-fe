/**
 * The type of the context's Matrix reaction sender (WFE-411), apart from
 * ./types so that file stays within its size limit.
 */
import type { ReactionToggle } from '../api/matrix/reactions';

/**
 * Sends the reaction {@link toggle} as the account {@link accountKey}, or takes
 * back its own (the app builds it: an encrypted room gets the reaction
 * encrypted). Resolves to null when the homeserver took it, else the message
 * to show.
 */
export type ReactionSender = (accountKey: string, toggle: ReactionToggle) => Promise<string | null>;
