/**
 * Opening an account's listens window (decisions 13 and 23): the transition
 * `/listens` asks for. The window's target is the account's id, read through
 * the viewer's account, so one account's history is one window and opening it
 * again finds it. The title is `♪ @alice@host`; the window reads the handle
 * back from it, which also survives a saved desk.
 */

import type { WindowsAction } from '../windows/reducer';

/** The open variant of the window list's vocabulary, which this builds. */
type OpenAction = Extract<WindowsAction, { readonly type: 'open' }>;

/** What a listens window's title puts before the handle. */
const TITLE_PREFIX = '♪ @';

/** Whose listens: the account's id and its full handle, without a leading `@`. */
export type ListensSubject = {
  readonly id: string;
  readonly handle: string;
};

/** The window-list transition that opens {@link subject}'s listens, read through {@link accountKey}. */
export function listensWindowOpen(subject: ListensSubject, accountKey: string | null): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'listens', accountKey, target: subject.id },
    title: `${TITLE_PREFIX}${subject.handle}`,
  };
}

/** The handle a listens window titled {@link title} is about, without a leading `@`. */
export function listensHandle(title: string): string {
  return title.slice(TITLE_PREFIX.length);
}
