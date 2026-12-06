/**
 * The composer window's content (decision 13): the shared form
 * (src/views/ComposerForm), over the draft the app state keeps for this window,
 * with a "Post as" picker above it, the window's attachments under the text
 * (src/views/MediaLines, WFE-205) and the window's client messages — the confirmation
 * after a send — in the scrollback below. The window's account sets the limit
 * and the audiences offered; picking another account moves the window to it,
 * and an audience that account's instance does not serve (`local` on Mastodon)
 * falls back to the reader's default; an open poll is fitted to the new
 * instance's poll limits (WFE-206). Attachments belong to the account that
 * uploaded them, so picking another account takes them off the draft. Files
 * pasted or dropped onto the pane attach to this composer alone. A reply
 * composer (WFE-244) is bound to the post it answers and a quote composer
 * (WFE-262) to the post it quotes: the picker gives way to the dim excerpt of
 * that post (./ComposerHeader), since the post goes out as the account of the
 * line it came from. An edit composer (WFE-268) is bound to the post it
 * rewrites the same way, its audience locked, and offers neither attachments
 * nor a poll, since the edit keeps the post's own — its language included. Every
 * other composer can schedule its post (decision 25) and names its language
 * (src/views/PostLanguageControl, WFE-467). A composer that restored an unsent
 * draft says so above the form (WFE-465, ./ComposerDraftNote).
 */

import type { ComponentProps, JSX } from 'react';

import { ComposerDraftNote } from './ComposerDraftNote';
import { ComposerHeader } from './ComposerHeader';
import styles from './ComposerWindow.module.css';
import { useAccountPick } from './useAccountPick';
import { useComposerCompletion } from './useComposerCompletion';
import { useComposerSend } from './useComposerSend';
import { useFocusOnReply } from './useFocusOnReply';
import { useT } from '../../i18n/I18nProvider';
import { composerLimits } from '../../state/composerActions';
import { mediaIdsOf } from '../../state/composerMedia';
import type { ComposerFields } from '../../state/draft';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { BufferView } from '../../views/BufferView';
import { ComposerForm } from '../../views/ComposerForm';
import { MediaLines } from '../../views/MediaLines';
import { PostLanguageControl } from '../../views/PostLanguageControl';
import { useComposerMedia } from '../../views/useComposerMedia';
import { useLinesDensity } from '../../views/useLinesDensity';
import { usePaneDrop } from '../../views/usePaneDrop';

/** The rows of the files the draft carries, under its text. */
function WindowMedia({
  media,
  lines,
}: {
  readonly media: ReturnType<typeof useComposerMedia>;
  readonly lines: boolean;
}): JSX.Element {
  return (
    <MediaLines
      items={media.items}
      lines={lines}
      onDescribe={media.describe}
      onFiles={media.add}
      onRemove={media.remove}
    />
  );
}

/** The restored-draft note over the picker, or over the post the composer is bound to. */
function WindowHeader({
  windowId,
  ...header
}: Omit<ComponentProps<typeof ComposerHeader>, 'accounts'> & {
  readonly windowId: string;
}): JSX.Element {
  const { accounts } = useAppState();
  return (
    <>
      <ComposerDraftNote accountKey={header.accountKey} windowId={windowId} />
      <ComposerHeader accounts={accounts} windowId={windowId} {...header} />
    </>
  );
}

/** The language control of window {@link windowId}'s draft. */
function WindowLanguage(props: {
  readonly windowId: string;
  readonly accountKey: string | null;
  readonly fields: ComposerFields;
}): JSX.Element {
  const dispatch = useAppDispatch();
  const { windowId, accountKey, fields } = props;
  return (
    <PostLanguageControl
      accountKey={accountKey}
      chosen={fields.language}
      onChoose={(language) => {
        dispatch({ type: 'composerEdit', windowId, patch: { language } });
      }}
      replyTo={fields.inReplyTo?.status.language}
    />
  );
}

/** The client messages of window {@link windowId}, such as the confirmation after a send. */
function Messages(props: {
  readonly title: string | undefined;
  readonly windowId: string;
}): JSX.Element {
  const logLabel = useT()('features.composer.log_label');
  return (
    <div className={styles['messages']}>
      <BufferView label={props.title ?? logLabel} windowId={props.windowId} />
    </div>
  );
}

/** The composer window: picker, form and confirmations of window {@link windowId}. */
export function ComposerWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const accountKey = win?.ref.accountKey ?? null;
  const limits = composerLimits(state, accountKey);
  const { fields, sending, error, send } = useComposerSend(windowId, accountKey);
  const media = useComposerMedia(windowId, accountKey);
  const lines = useLinesDensity(windowId);
  const { dragging, ...drop } = usePaneDrop(media.add);
  const pick = useAccountPick(windowId, media.items.length > 0);
  const editing = fields.editing !== undefined;
  const completion = useComposerCompletion(windowId, fields.text);
  useFocusOnReply(completion.ref, windowId, fields.inReplyTo !== undefined);

  return (
    <div className={[styles['window'], dragging ? styles['dropping'] : ''].join(' ')} {...drop}>
      <ComposerForm
        allowLocal={limits.allowLocal}
        attachments={editing ? null : <WindowMedia lines={lines} media={media} />}
        completion={completion}
        defaultVisibility={state.settings.defaultVisibility}
        error={error}
        fields={{ ...fields, mediaIds: [...(fields.mediaIds ?? []), ...mediaIdsOf(media.items)] }}
        header={
          <WindowHeader accountKey={accountKey} fields={fields} onPick={pick} windowId={windowId} />
        }
        language={
          editing ? null : (
            <WindowLanguage accountKey={accountKey} fields={fields} windowId={windowId} />
          )
        }
        lines={lines}
        maxCharacters={limits.maxCharacters}
        onChange={(patch) => {
          dispatch({ type: 'composerEdit', windowId, patch });
        }}
        onSend={send}
        schedulable={!editing}
        {...(editing ? {} : { pollLimits: limits.pollLimits })}
        sending={sending}
      />
      <Messages title={win?.title} windowId={windowId} />
    </div>
  );
}
