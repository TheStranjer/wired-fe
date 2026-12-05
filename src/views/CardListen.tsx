/**
 * The listen line of one card (decision 23): the latest listen of the post's
 * author, asked for through the account the line was fetched by (a feed's
 * lines may come through several), else the window's.
 */
import type { JSX } from 'react';

import { useLatestListen } from './LatestListensContext';
import { listenMaxAgeMs } from '../state/listenAge';
import { bufferFor, windowAccountKey } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import { CardListenLine } from '../ui/CardListenLine';

/** Which card, and the author of the post it displays (the original, for a boost). */
type CardListenProps = {
  readonly windowId: string;
  readonly lineKey: string;
  readonly authorId: string;
};

/** The author's listen line, or nothing when no listen is known. */
export function CardListen(props: CardListenProps): JSX.Element | null {
  const { windowId, lineKey, authorId } = props;
  const state = useAppState();
  const line = bufferFor(state, windowId).lines.find((candidate) => candidate.key === lineKey);
  const fetchedBy = line?.kind === 'post' || line?.kind === 'notification' ? line.accountKey : null;
  const listen = useLatestListen(fetchedBy ?? windowAccountKey(state, windowId), authorId);
  return listen === null ? null : (
    <CardListenLine
      clockFormat={state.settings.clockFormat}
      listen={listen}
      maxAgeMs={listenMaxAgeMs(state.settings.listenMaxAge)}
    />
  );
}
