/**
 * The input box docked under a DM window's messages (WFE-207): the compact
 * composer form (src/views/ComposerForm) over a text this component keeps, so
 * answering a conversation does not need the command line. A send is exactly
 * what the command line's plain text does in this window (./directDraft):
 * mentioning the person the window is private with, `direct`, answering the
 * newest direct post — and the posted status lands in the window's scrollback.
 * The box has its own media (WFE-289): its attach button and the rows under the text
 * (src/views/BoxMedia) hold files apart from the command line's pending
 * media and every other box's, and a send carries them (./useDirectSend).
 * Success empties the box and its media; a failure shows inside it with the
 * text and the media kept for a retry. Text left unsent is kept as the draft
 * of this conversation and restored (WFE-465, src/views/useBoxDraft). Typing here is insert-mode typing:
 * focusing the box leaves navigation mode, the way focusing the command line
 * does.
 */

import type { JSX } from 'react';

import { useDirectCompletion } from './useDirectCompletion';
import { useDirectSend } from './useDirectSend';
import { composerLimits } from '../../state/composerActions';
import type { ComposerFields } from '../../state/draft';
import { draftContext } from '../../state/drafts';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { boxFormProps } from '../../views/boxFormProps';
import { BoxMedia } from '../../views/BoxMedia';
import { ComposerForm } from '../../views/ComposerForm';
import { type BoxDraft, useBoxDraft } from '../../views/useBoxDraft';
import { useComposerMedia } from '../../views/useComposerMedia';
import { useLinesDensity } from '../../views/useLinesDensity';
import type { WindowState } from '../../windows/model';

/** What the box holds when nothing is typed: the audience is the window's, never chosen. */
const EMPTY: ComposerFields = { text: '', spoiler: '', visibility: 'direct' };

/** The text of {@link win}'s box and its unsent draft. */
function useDmDraft(win: WindowState, mediaCount: number): BoxDraft {
  const { target, accountKey } = win.ref;
  return useBoxDraft({
    accountKey: target === null ? null : accountKey,
    context: draftContext({ kind: 'dm', id: target ?? '' }),
    box: 'dm',
    to: target ?? '',
    opened: EMPTY,
    mediaCount,
  });
}

/** The box of DM window {@link win}. */
export function DmInput({ win }: { readonly win: WindowState }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const media = useComposerMedia(win.id, win.ref.accountKey);
  const lines = useLinesDensity(win.id);
  const { sending, error, send } = useDirectSend(win, media.items);
  const box = useDmDraft(win, media.items.length);
  const { fields } = box;
  const completion = useDirectCompletion(win, fields, box.setFields);
  const limits = composerLimits(state, win.ref.accountKey);

  return (
    <ComposerForm
      {...boxFormProps(box, limits.pollLimits)}
      allowLocal={false}
      attachments={<BoxMedia lines={lines} media={media} />}
      compact
      completion={completion}
      error={error}
      lines={lines}
      maxCharacters={limits.maxCharacters}
      onFocus={() => {
        if (state.mode === 'navigation') {
          dispatch({ type: 'mode', mode: 'insert' });
        }
      }}
      onSend={() => {
        void send(fields).then((sent) => {
          if (sent) {
            box.sent();
          }
        });
      }}
      sending={sending}
    />
  );
}
