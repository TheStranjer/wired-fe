/**
 * The post language of a thread window's docked box (WFE-467): the answered
 * post's language until the reader picks one. The pick is held apart from the
 * typed fields, so it stays with the box after a send empties them.
 */

import { type JSX, useState } from 'react';

import { replyTargetLanguage } from './threadReply';
import type { ComposerFields } from '../../state/draft';
import { useAppState } from '../../state/StateContext';
import { PostLanguageControl } from '../../views/PostLanguageControl';
import type { WindowState } from '../../windows/model';

/** The box's fields with its pick, and the control that makes one. */
export type ThreadLanguage = {
  readonly fields: ComposerFields;
  readonly control: JSX.Element;
};

/** The language of thread window {@link win}'s box, which holds {@link base}. */
export function useThreadLanguage(win: WindowState, base: ComposerFields): ThreadLanguage {
  const state = useAppState();
  const [chosen, setChosen] = useState<string>();
  return {
    fields: chosen === undefined ? base : { ...base, language: chosen },
    control: (
      <PostLanguageControl
        accountKey={win.ref.accountKey}
        chosen={chosen}
        onChoose={setChosen}
        replyTo={replyTargetLanguage(state, win)}
      />
    ),
  };
}
