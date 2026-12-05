/**
 * The input box docked under a thread window's scrollback (WFE-286): the
 * compact composer form (src/views/ComposerForm) over a text this component
 * keeps, wired to the thread the way ../dm/DmInput is wired to its
 * conversation. Plain text answers the window's target post exactly as the
 * command line's does (./threadReply); a line starting with `/` runs as a
 * command with this thread active (./useThreadSend). The box starts from the
 * answered post's audience and warning (`replyDefaults`), so it shows the real
 * defaults. It has its own media (WFE-289): `[📎]` and the rows under the text
 * (src/views/MediaLines) hold files apart from the command line's pending
 * media and every other box's, and a reply carries them. Success empties the
 * box and its media; a failure or a refusal shows inside it with the text and
 * the media kept. Text left unsent is kept as the draft of the reply and
 * restored (WFE-465, ./useThreadDraft). Focusing the box leaves navigation mode
 * and makes the thread the active window. While the target post has not loaded
 * the box is disabled and says so. Its post language (./useThreadLanguage,
 * WFE-467) starts as the answered post's and keeps what the reader picks.
 */

import type { JSX } from 'react';

import { useThreadCompletion } from './useThreadCompletion';
import { useThreadDraft } from './useThreadDraft';
import { useThreadLanguage } from './useThreadLanguage';
import { useThreadSend } from './useThreadSend';
import { useT } from '../../i18n/I18nProvider';
import { composerLimits } from '../../state/composerActions';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { boxFormProps } from '../../views/boxFormProps';
import { ComposerForm } from '../../views/ComposerForm';
import { MediaLines } from '../../views/MediaLines';
import { type ComposerMediaApi, useComposerMedia } from '../../views/useComposerMedia';
import type { WindowState } from '../../windows/model';

/** The rows of the files the box holds, under its text. */
function BoxMedia({ media }: { readonly media: ComposerMediaApi }): JSX.Element {
  return (
    <MediaLines
      compact
      items={media.items}
      onDescribe={media.describe}
      onFiles={media.add}
      onRemove={media.remove}
    />
  );
}

/** The box of thread window {@link win}. */
export function ThreadInput({ win }: { readonly win: WindowState }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const media = useComposerMedia(win.id, win.ref.accountKey);
  const { sending, error, send, activate } = useThreadSend(win, media.items);
  const draft = useThreadDraft(win, media.items.length);
  const { waiting } = draft;
  const { box, control } = useThreadLanguage(win, draft.box);
  const completion = useThreadCompletion(win, box.fields, box.setFields);
  const limits = composerLimits(state, win.ref.accountKey);
  const t = useT();

  return (
    <ComposerForm
      {...boxFormProps(box, limits.pollLimits)}
      allowLocal={false}
      attachments={<BoxMedia media={media} />}
      compact
      completion={completion}
      disabled={waiting}
      error={error}
      language={waiting ? null : control}
      maxCharacters={limits.maxCharacters}
      onFocus={() => {
        if (state.mode === 'navigation') {
          dispatch({ type: 'mode', mode: 'insert' });
        }
        activate();
      }}
      onSend={() => {
        void send(box.fields).then((sent) => {
          if (sent) {
            box.sent();
          }
        });
      }}
      placeholder={waiting ? t('features.thread.loading') : ''}
      sending={sending}
    />
  );
}
