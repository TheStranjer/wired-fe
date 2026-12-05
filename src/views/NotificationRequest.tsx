/**
 * What a follow request notification adds to a card or an IRC line: the
 * selected look navigation gives its row, kept in view, and the buttons that
 * answer it, naming the request by the label its window gave the line.
 */
import { useEffect, useRef } from 'react';
import type { JSX, ReactNode, RefObject } from 'react';

import { FollowRequestButtons } from './FollowRequestButtons';
import styles from './NotificationLine.module.css';
import type { NotificationLineData } from '../state/buffer';
import { labelForStatus } from '../state/bufferSelection';
import { bufferFor, windowAccountKey } from '../state/selectors';
import { useAppState } from '../state/StateContext';

/** Props of {@link NotificationRequest}: the line, and how it is otherwise drawn. */
export type NotificationRequestProps = {
  readonly windowId: string;
  readonly line: NotificationLineData;
  readonly children: ReactNode;
};

/** The row's node, brought into view whenever {@link selected} turns true. */
function useSelectedRow(selected: boolean): RefObject<HTMLDivElement | null> {
  const rowRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const row = rowRef.current;
    // jsdom implements no scrollIntoView, so the element is asked first.
    if (selected && row !== null && 'scrollIntoView' in row) {
      row.scrollIntoView({ block: 'nearest' });
    }
  }, [selected]);
  return rowRef;
}

/** One follow request: its notification, then its buttons or its outcome. */
export function NotificationRequest(props: NotificationRequestProps): JSX.Element {
  const { windowId, line, children } = props;
  const state = useAppState();
  const buffer = bufferFor(state, windowId);
  const selected = buffer.selectedKey === line.key;
  const rowRef = useSelectedRow(selected);
  const { account } = line.notification;
  return (
    <div
      aria-current={selected ? 'true' : undefined}
      className={selected ? styles['selected'] : undefined}
      ref={rowRef}
    >
      {children}
      <FollowRequestButtons
        accountId={account.id}
        accountKey={line.accountKey ?? windowAccountKey(state, windowId)}
        acct={account.acct}
        target={labelForStatus(buffer, line.key) ?? `@${account.acct}`}
      />
    </div>
  );
}
