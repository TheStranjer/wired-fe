/**
 * Opening a post's engagement window (decision 13, WFE-458): who favourited,
 * boosted or reacted to it. The window's target is the status id and `tab`
 * names the list; changing tabs opens that list's window in the same pane and
 * closes the one stepped from, as the media window steps.
 */

import { t } from '../i18n/translate';
import type { EngagementTab } from '../lib/engagementTab';
import type { WindowState } from '../windows/model';
import type { WindowsAction } from '../windows/reducer';

/** The open variant of the window list's vocabulary, which this builds. */
type OpenAction = Extract<WindowsAction, { readonly type: 'open' }>;

/** The post a window is about. */
type EngagementSubject = {
  readonly statusId: string;
  /** The account that reads the lists. */
  readonly accountKey: string | null;
  /** The label the opening window gave the post, when it had one. */
  readonly label: string | null;
  /** The author's `acct`, which names a post without a label. */
  readonly acct: string;
};

/**
 * The window-list transition that opens the {@link tab} list of
 * {@link subject}, titled `who · [a3]` or `who · post by @alice`.
 */
export function engagementWindowOpen(subject: EngagementSubject, tab: EngagementTab): OpenAction {
  const { statusId, accountKey, label, acct } = subject;
  return {
    type: 'open',
    ref: { kind: 'engagement', accountKey, target: statusId, tab },
    title:
      label === null
        ? t('state.engagement_by_title', { handle: acct })
        : t('state.engagement_title', { label }),
  };
}

/**
 * The transitions that move the engagement window {@link win} to {@link tab};
 * none when it already shows that list.
 */
export function engagementStep(win: WindowState, tab: EngagementTab): readonly WindowsAction[] {
  if (win.ref.tab === tab) {
    return [];
  }
  return [
    { type: 'activate', id: win.id },
    { type: 'open', ref: { ...win.ref, tab }, title: win.title },
    { type: 'close', id: win.id },
  ];
}
