/**
 * The post language of a thread window's docked box (WFE-467): a restored
 * draft's, else the answered post's, until the reader picks one. The pick joins
 * the box's fields, so the unsent draft keeps it (WFE-465), and is also held
 * apart, so it stays with the box after a send empties them.
 */

import { type JSX, useState } from 'react';

import { replyTargetLanguage } from './threadReply';
import { useAppState } from '../../state/StateContext';
import { PostLanguageControl } from '../../views/PostLanguageControl';
import type { BoxDraft } from '../../views/useBoxDraft';
import type { WindowState } from '../../windows/model';

/** The box with its language, and the control that picks one. */
export type ThreadLanguage = {
  readonly box: BoxDraft;
  readonly control: JSX.Element;
};

/** The language of thread window {@link win}'s box, whose draft is {@link draft}. */
export function useThreadLanguage(win: WindowState, draft: BoxDraft): ThreadLanguage {
  const state = useAppState();
  const [picked, setPicked] = useState<string>();
  const { fields } = draft;
  const chosen = picked ?? fields.language;
  return {
    box: chosen === undefined ? draft : { ...draft, fields: { ...fields, language: chosen } },
    control: (
      <PostLanguageControl
        accountKey={win.ref.accountKey}
        chosen={chosen}
        onChoose={(language) => {
          setPicked(language);
          draft.setFields({ ...fields, language });
        }}
        replyTo={replyTargetLanguage(state, win)}
      />
    ),
  };
}
