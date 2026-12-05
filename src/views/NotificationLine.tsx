/**
 * One notification in the scrollback (AGENTS.md "Windows, like IRC buffers").
 * A `mention` is a post aimed at this account, so it is shown as the very row
 * the timeline shows — reused whole from ./PostLine, nick click included —
 * prefixed by a dim `@` so the reader sees, at a glance, that they are in it.
 * Every other kind is a client message: the `***` sentence
 * ./notificationText spells out, on the notification's own clock. Since
 * WFE-106 the actor's handle leads that sentence as a click target, opening
 * their profile window; the kinds whose sentence names no actor stay plain.
 * When the window's density is `cards` (decision 15, WFE-233) the notification
 * is drawn by ./NotificationCard instead. A follow request gets its buttons
 * (./NotificationRequest) under the card or the line.
 */
import type { JSX } from 'react';

import { FilteredExcerpt } from './FilteredExcerpt';
import { openActor, withoutActor } from './notificationActor';
import { NotificationCard } from './NotificationCard';
import { hasWords } from './notificationExcerpt';
import styles from './NotificationLine.module.css';
import { NotificationRequest } from './NotificationRequest';
import { notificationText } from './notificationText';
import { PostLine } from './PostLine';
import { viewerFor } from './postLineProps';
import { viaFor } from './via';
import { fullHandle } from '../accounts/handle';
import type { Status } from '../api/schemas/status';
import { useLocale } from '../i18n/I18nProvider';
import type { AppState } from '../state/appState';
import type { NotificationLineData } from '../state/buffer';
import { labelForStatus } from '../state/bufferSelection';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { SystemLine } from '../ui/SystemLine';

/** Props of {@link NotificationLine}: the window the line is shown in, and the line. */
type NotificationLineProps = {
  readonly windowId: string;
  readonly line: NotificationLineData;
};

/** The label this window gave the notification's status or follow request, or null. */
function statusLabel(state: AppState, windowId: string, line: NotificationLineData): string | null {
  const { status, kind } = line.notification;
  const id = kind === 'follow_request' ? line.key : status?.id;
  return id === undefined ? null : labelForStatus(bufferFor(state, windowId), id);
}

/** A mention: the post itself as a timeline row, marked with a dim `@`. */
function mentionRow(props: NotificationLineProps, status: Status): JSX.Element {
  const { windowId, line } = props;
  return (
    <div className={styles['mention']}>
      <span aria-hidden="true" className={styles['marker']}>
        @
      </span>
      <PostLine lineKey={line.key} status={status} windowId={windowId} />
    </div>
  );
}

/** The post a mention shows as its own row: one with words; none for the rest. */
function mentionedPost(notification: NotificationLineData['notification']): Status | null {
  const { status } = notification;
  return notification.kind === 'mention' && status !== null && hasWords(status) ? status : null;
}

/**
 * The `***` client message of a notification, its actor a click target when it
 * leads. In a multi-account feed it carries the account marker, unless
 * `marked` is false because the post under it already does.
 */
function NotificationMessage(
  props: NotificationLineProps & { readonly marked: boolean },
): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const { windowId, line, marked } = props;
  const { notification } = line;
  const viewer = viewerFor(state, windowId);
  const sentence = notificationText(notification, statusLabel(state, windowId, line), viewer);
  const handle = `@${fullHandle(notification.account, viewer.origin)}`;
  const rest = withoutActor(sentence, handle);
  const actor =
    rest === null
      ? undefined
      : {
          handle,
          onSelect: openActor({ state, go: dispatch }, windowId, notification.account),
        };
  return (
    <SystemLine
      actor={actor}
      clockFormat={state.settings.clockFormat}
      date={new Date(notification.created_at)}
      level="info"
      text={rest ?? sentence}
      via={marked ? viaFor(state, windowId, line.key) : null}
    />
  );
}

/**
 * One IRC notification line: a mention with words as its post, a quote as its
 * sentence over the quoting post, anything else as a client message.
 */
function IrcNotification(props: NotificationLineProps): JSX.Element {
  const { notification } = props.line;
  const shown = mentionedPost(notification);
  if (shown !== null) {
    return mentionRow(props, shown);
  }
  if (notification.kind === 'quote' && notification.status !== null) {
    return (
      <>
        <FilteredMessage {...props} marked={false} noticed={false} />
        {mentionRow(props, notification.status)}
      </>
    );
  }
  return <FilteredMessage {...props} marked noticed />;
}

/**
 * The client message with a collapsed post's words left out, and — when
 * `noticed`, i.e. no post row below says so itself — the notice under it.
 */
function FilteredMessage(
  props: NotificationLineProps & { readonly marked: boolean; readonly noticed: boolean },
): JSX.Element {
  const { windowId, line, marked, noticed } = props;
  return (
    <FilteredExcerpt line={line} windowId={windowId}>
      {({ notification, notice }) => (
        <>
          <NotificationMessage
            line={{ ...line, notification }}
            marked={marked}
            windowId={windowId}
          />
          {noticed ? notice : undefined}
        </>
      )}
    </FilteredExcerpt>
  );
}

/** One notification: a card or an IRC line, as the window's resolved density says. */
export function NotificationLine(props: NotificationLineProps): JSX.Element {
  useLocale();
  const state = useAppState();
  const cards = displayFor(state, props.windowId).density === 'cards';
  const shown = cards ? <NotificationCard {...props} /> : <IrcNotification {...props} />;
  return props.line.notification.kind === 'follow_request' ? (
    <NotificationRequest {...props}>{shown}</NotificationRequest>
  ) : (
    shown
  );
}
