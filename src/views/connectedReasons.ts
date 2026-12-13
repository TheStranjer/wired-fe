/**
 * The words of the Connected timeline's reasons (decision 28): why a post is
 * there, as the one dim line above it. The server sends the reasons strongest
 * first, so the line keeps the first two. Pure: reasons and `t` in, text out.
 */
import type { ConnectedReason } from '../api/schemas/connectedReason';
import type { Translate } from '../i18n/messages';

/** The words of one reason. */
export function reasonWords(reason: ConnectedReason, t: Translate): string {
  switch (reason.kind) {
    case 'followed':
      return t('features.connected.reason.followed');
    case 'affinity':
      return t('features.connected.reason.affinity');
    case 'social_proof':
      return t('features.connected.reason.social_proof', { count: reason.count });
    case 'tag':
      return t('features.connected.reason.tag', { tag: reason.tag });
    case 'trending':
      return reason.domain === null
        ? t('features.connected.reason.trending_here')
        : t('features.connected.reason.trending_on', { domain: reason.domain });
    case 'exploration':
      return t('features.connected.reason.exploration');
    case 'new_author':
      return t('features.connected.reason.new_author');
    case 'similar':
      return t('features.connected.reason.similar');
  }
}

/** The line for {@link reasons}: their first two, joined; null when there are none. */
export function reasonText(reasons: readonly ConnectedReason[], t: Translate): string | null {
  const [first, second] = reasons;
  if (first === undefined) {
    return null;
  }
  if (second === undefined) {
    return t('features.connected.reason_one', { first: reasonWords(first, t) });
  }
  return t('features.connected.reason_two', {
    first: reasonWords(first, t),
    second: reasonWords(second, t),
  });
}
