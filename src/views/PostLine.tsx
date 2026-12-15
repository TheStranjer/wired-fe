/**
 * One status as one scrollback entry, seen through its window's account
 * (AGENTS.md "Layout": src/views is the rendering shared by every window).
 * `LineView` draws it for a post line and `NotificationLine` reuses it for a
 * mention, so what an ordinary timeline shows and what a notification shows
 * are the very same thing. The window's resolved `density` (decision 15) picks
 * the rendering: a card by default, the IRC row when the setting or the
 * window's own override says `lines`; `avatars` decides whether a card shows
 * pictures; a card shows its author's latest listen (./CardListen); a direct post's card also names who it is between, and in a DM
 * window sits as a chat bubble (WFE-234, ./dmView). Nothing here holds state: the clock format, the label, the
 * selection and the open content warnings all come from the app state, and a
 * click asks the one reducer for the transition. When the selection moves onto
 * the entry, the view keeps it in view. Clicking the nick opens the author's
 * profile window (WFE-106); a mention or hashtag link in the body opens its
 * profile or tag window the same way (WFE-156, ./openContentLink). A card's `☺`
 * button opens the emoji picker (WFE-265, ./usePostPicker), fed by the window's
 * own account and choosing through the same line runner as the command line.
 * A plain click on an attachment runs `/media <label> <n>` the same way
 * (WFE-264), so it opens in the media window rather than a browser tab. The
 * reader's filters wrap the whole entry (./FilteredPost). A `connected` window
 * says why each post is there and offers `/less` on it (./reasonLineFor), and
 * one that learns is told what is opened (./impressionOpens).
 */
import { use, type JSX } from 'react';

import { CardListen } from './CardListen';
import { FilteredPost } from './FilteredPost';
import { ImpressionContext } from './ImpressionContext';
import { withOpens } from './impressionOpens';
import { usePostActions, type PostActions } from './PostActionsContext';
import {
  cardName,
  dmCardProps,
  previewOf,
  sharedPostProps,
  viewerFor,
  type PostLineTarget,
} from './postLineProps';
import { postView } from './postView';
import { actionLinesFor, reasonLineFor } from './reasonLineFor';
import { usePostConfirm } from './usePostConfirm';
import { usePostPicker } from './usePostPicker';
import { useRowRef } from './useRowRef';
import { useT } from '../i18n/I18nProvider';
import { isAnonKey } from '../state/anonAccount';
import { labelForStatus } from '../state/bufferSelection';
import { bufferFor, displayFor, windowAccountKey } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostCard } from '../ui/PostCard';
import { PostRow, type PostRowProps } from '../ui/PostRow';

/** The handler of a double-click on the post labelled {@link label}: run `/pop` on it. */
function popOf(actions: PostActions, label: string): () => void {
  return () => {
    actions.run({ line: `/pop ${label}`, prefill: false });
  };
}

/**
 * The handler of a click on attachment `index` (zero-based) of the post labelled
 * {@link label}: run `/media <label> <index + 1>` (WFE-264). The registry having
 * no `/media` leaves it out, so the attachment links stay the browser's.
 */
function openMediaOf(actions: PostActions, label: string): ((index: number) => void) | undefined {
  if (actions.linesFor(label)['media'] === undefined) {
    return undefined;
  }
  return (index) => {
    actions.run({ line: `/media ${label} ${String(index + 1)}`, prefill: false });
  };
}

/** What both renderings do with the post labelled {@link label}: open an attachment, or pop it. */
function handlersOf(
  actions: PostActions,
  label: string,
): Pick<PostRowProps, 'onOpenMedia' | 'onPop'> {
  return { onOpenMedia: openMediaOf(actions, label), onPop: popOf(actions, label) };
}

/**
 * What a press on a card's action bar does: {@link normal}, except on a card of
 * a signed-out window (WFE-340), where it runs its line outright — never a
 * prefill or a confirm dialog — so the command's own refusal answers it.
 */
function pressOf(
  signedOut: boolean,
  normal: (line: PostActionLine) => void,
  actions: PostActions,
): (line: PostActionLine) => void {
  return signedOut
    ? (action) => {
        actions.run({ line: action.line, prefill: false });
      }
    : normal;
}

/** {@link shared} with its media behind the sensitive cover when {@link blur} says so. */
function covered<T extends { readonly sensitive: boolean }>(shared: T, blur: boolean): T {
  return { ...shared, sensitive: shared.sensitive || blur };
}

/** The card's listen line: the displayed post's author's (a boost's original). */
function listenOf({ windowId, lineKey, status }: PostLineTarget): JSX.Element {
  const authorId = (status.reblog ?? status).account.id;
  return <CardListen authorId={authorId} lineKey={lineKey} windowId={windowId} />;
}

/**
 * What both renderings are handed: the post as the window sees it, the props
 * they share with their handlers, and the actions the app lends.
 */
function useSharedProps(props: PostLineTarget & { readonly blur: boolean }) {
  const t = useT();
  const { windowId, status } = props;
  const state = useAppState();
  const actions = usePostActions();
  const buffer = bufferFor(state, windowId);
  const view = postView(status, viewerFor(state, windowId), (id) => labelForStatus(buffer, id));
  const shared = {
    ...covered(sharedPostProps({ state, go: useAppDispatch() }, props, view), props.blur),
    reason: reasonLineFor(state, props, t),
  };
  const handled = { ...shared, ...handlersOf(actions, shared.label) };
  return { view, actions, shared: withOpens(handled, status.id, use(ImpressionContext)) };
}

/** The post itself, its media covered when a `blur` filter says so. */
function OpenPost(props: PostLineTarget & { readonly blur: boolean }): JSX.Element {
  const { windowId, status } = props;
  const state = useAppState();
  const { view, actions, shared } = useSharedProps(props);
  const rowRef = useRowRef(shared.selected);
  const picker = usePostPicker(windowAccountKey(state, windowId), shared.label, actions.run);
  const confirm = usePostConfirm(actions, shared.label, view);
  const display = displayFor(state, windowId);
  const signedOut = isAnonKey(windowAccountKey(state, windowId));
  if (display.density === 'lines') {
    return <PostRow {...shared} author={view.author} boostedBy={view.boostedBy} ref={rowRef} />;
  }
  return (
    <>
      <PostCard
        {...shared}
        author={{ ...view.author, ...cardName(status) }}
        boostedBy={view.boostedBy}
        preview={previewOf(status)}
        ref={rowRef}
        actionLines={actionLinesFor(state, windowId, actions.linesFor(shared.label))}
        listen={listenOf(props)}
        onAction={pressOf(signedOut, confirm.onAction, actions)}
        reactPicker={picker}
        readOnly={signedOut}
        showAvatar={display.avatars}
        showImages={display.images}
        timestamps={state.settings.timestamps}
        {...dmCardProps(state, props, view)}
      />
      {confirm.dialog}
    </>
  );
}

/** One post as the window's account and filters let it be seen. */
export function PostLine(props: PostLineTarget): JSX.Element {
  return <FilteredPost {...props}>{(blur) => <OpenPost {...props} blur={blur} />}</FilteredPost>;
}
