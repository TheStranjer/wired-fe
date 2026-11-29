/**
 * The shell's side of typing notifications (WFE-376): tells the room of the
 * focused room window that the reader is typing while the command line holds a
 * message, and that they stopped when the line is cleared or sent, when focus
 * leaves the window, when `matrixSendTyping` goes off, or when the shell goes.
 * What is sent and how often is ../matrix/typingNotifier's.
 */

import { useEffect, useState } from 'react';

import { typingTarget } from './typingTarget';
import { createTypingNotifier } from '../matrix/typingNotifier';
import { sendTyping } from '../matrix/typingSend';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppState } from '../state/StateContext';

/** Reports the typing of the command line's {@link text} to the room the reader is in. */
export function useTypingNotifier(text: string): void {
  const state = useAppState();
  const deps = useRefreshDeps();
  const [notifier] = useState(() =>
    createTypingNotifier(
      (target, typing) => {
        sendTyping(deps, target, typing);
      },
      () => Date.now(),
    ),
  );
  const target = typingTarget(state, text);
  const accountKey = target?.accountKey ?? null;
  const roomId = target?.roomId ?? null;
  useEffect(() => {
    notifier.update(accountKey === null || roomId === null ? null : { accountKey, roomId });
  }, [notifier, accountKey, roomId, text]);
  useEffect(
    () => () => {
      notifier.update(null);
    },
    [notifier],
  );
}
