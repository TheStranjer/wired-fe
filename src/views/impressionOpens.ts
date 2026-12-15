/**
 * The opens a post reports for Connected's learning (decision 28): its thread,
 * its media, its author's profile and a link in its body. Pure: handlers in,
 * handlers out.
 */

import type { ReportOpen } from './ImpressionContext';
import type { OpenKind } from '../state/impressionTracker';
import type { PostRowProps } from '../ui/PostRow';

/** The handlers of a post that open something. */
type Openers = Pick<PostRowProps, 'onPop' | 'onOpenMedia' | 'onSelectAuthor' | 'onContentLink'>;

/** {@link handler}, calling {@link report} first. */
function after<A extends unknown[], R>(
  report: () => void,
  handler: (...args: A) => R,
): (...args: A) => R {
  return (...args) => {
    report();
    return handler(...args);
  };
}

/**
 * {@link props} with each opening handler telling {@link opened} about post
 * {@link statusId} before it acts; {@link props} itself when nobody is told.
 */
export function withOpens<P extends Openers>(
  props: P,
  statusId: string,
  opened: ReportOpen | null,
): P {
  if (opened === null) {
    return props;
  }
  const report = (kind: OpenKind) => (): void => {
    opened(statusId, kind);
  };
  const { onPop, onOpenMedia, onSelectAuthor, onContentLink } = props;
  return {
    ...props,
    onPop: after(report('thread'), onPop),
    onOpenMedia: onOpenMedia === undefined ? undefined : after(report('media'), onOpenMedia),
    onSelectAuthor: after(report('profile'), onSelectAuthor),
    onContentLink: after(report('link'), onContentLink),
  };
}
