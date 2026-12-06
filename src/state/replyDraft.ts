/**
 * The draft that answers one post (AGENTS.md "The command line is the
 * composer", WFE-104): what typing into a thread window starts from. A reply
 * keeps the audience of the post it answers — direct stays direct, private
 * stays private, unlisted stays unlisted — while a public or local post
 * leaves the reader's own default to decide; it carries the content warning
 * of the post answered, so the answer stays behind the same fold; and it
 * @-mentions the author and everyone the answered post mentions, except the
 * replier themselves and anyone their typed text already names — or, where the
 * server takes an explicit recipient list, lists them as `to` instead. Pure: the
 * status, the replier's own account handle and the typed text arrive as
 * parameters, so every path that replies builds the same draft. The reply
 * composer's starting fields (WFE-244) are built here too.
 */

import type { ComposerFields, Draft } from './draft';
import { type Recipients, allAddressed } from './recipients';
import type { Replier } from './replier';
import type { Status, Visibility } from '../api/schemas/status';
import { twoLetterCode } from '../lib/languageCode';

/** The audiences a reply keeps for itself; anything else takes the default. */
const KEPT_VISIBILITY: ReadonlyMap<Visibility, Visibility> = new Map([
  ['direct', 'direct'],
  ['private', 'private'],
  ['unlisted', 'unlisted'],
]);

/** The accts a reply answers: the author first, then every mention. */
function respondentAccts(status: Status): string[] {
  return [status.account.acct, ...status.mentions.map((mention) => mention.acct)];
}

/** The accts a reply answers besides the reader: not their own, once each, in order. */
function recipientAccts(accts: readonly string[], ownAcct: string): string[] {
  const own = ownAcct.toLowerCase();
  const seen = new Set<string>();
  return accts.filter((acct) => {
    const key = acct.toLowerCase();
    if (key === own || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/** The accts the reply must name in its text: the recipients {@link text} does not already name. */
function missingAccts(recipients: readonly string[], text: string): string[] {
  const lowered = text.toLowerCase();
  return recipients.filter((acct) => !lowered.includes(`@${acct.toLowerCase()}`));
}

/** {@link text} with `@<acct> ` in front for every respondent {@link missing} names. */
function prefixedText(missing: readonly string[], text: string): string {
  if (missing.length === 0) {
    return text;
  }
  return `${missing.map((acct) => `@${acct}`).join(' ')} ${text}`;
}

/** The text and recipients of a reply: handles written into the text, or listed as `to` and left out of it. */
function addressing(
  recipients: readonly string[],
  replier: Replier,
  text: string,
): Pick<Draft, 'text' | 'to'> {
  if (replier.inBody) {
    return { text: prefixedText(missingAccts(recipients, text), text) };
  }
  return { text, ...(recipients.length === 0 ? {} : { to: recipients }) };
}

/**
 * The {@link Draft} that answers {@link status} with {@link text}: the status's
 * id as the answered post, the status's content warning, its language when it
 * has one (WFE-467), and the status's audience when it is one a reply keeps —
 * left unset otherwise, so the reader's default fills it (src/state/draft).
 * The respondents are written into the text as `@<acct> ` prefixes when
 * {@link replier} says so; otherwise the text stays as typed and they are the
 * draft's `to` (WFE-477, src/state/replier).
 */
export function replyDraft(status: Status, replier: Replier, text: string): Draft {
  const visibility = KEPT_VISIBILITY.get(status.visibility);
  const language = twoLetterCode(status.language);
  const recipients = recipientAccts(respondentAccts(status), replier.ownAcct);
  return {
    ...addressing(recipients, replier, text),
    spoilerText: status.spoiler_text,
    ...(visibility === undefined ? {} : { visibility }),
    inReplyToId: status.id,
    ...(language === null ? {} : { language }),
  };
}

/** The audiences from widest to narrowest; `local` stays on the instance, so it sits under public. */
const BREADTH: readonly Visibility[] = ['public', 'local', 'unlisted', 'private', 'direct'];

/** The narrower of two audiences: a reply never reaches further than the post or the default. */
function narrower(first: Visibility, second: Visibility): Visibility {
  return BREADTH.indexOf(first) >= BREADTH.indexOf(second) ? first : second;
}

/**
 * The fields of a reply composer bound to {@link status} (WFE-244): the text
 * holds just the `@<acct> ` mentions {@link replyDraft} computes, the content
 * warning is the post's, the audience is the post's capped by
 * {@link defaultVisibility} (never wider than either), and the answered post
 * and the account of its line travel along. The recipients start all addressed
 * (WFE-477), empty when the text names them.
 */
export function replyFields(
  status: Status,
  reply: Replier & {
    readonly accountKey: string | null;
    readonly defaultVisibility: Visibility;
  },
): Pick<ComposerFields, 'text' | 'spoiler' | 'visibility' | 'inReplyTo'> & {
  readonly recipients: Recipients;
} {
  const draft = replyDraft(status, reply, '');
  return {
    text: draft.text,
    recipients: allAddressed(draft.to ?? []),
    spoiler: status.spoiler_text,
    visibility: narrower(status.visibility, reply.defaultVisibility),
    inReplyTo: { status, accountKey: reply.accountKey },
  };
}
