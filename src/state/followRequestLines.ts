/**
 * The follow request lines of a window's scrollback. A follow request carries
 * no post, yet it can be answered, so navigation selects its line and the
 * window's label book labels it by its line key.
 */

import type { Buffer, LineData, NotificationLineData } from './buffer';
import { idForLabel } from '../windows/labels';

/** Whether {@link line} is a follow request notification. */
export function isFollowRequest(line: LineData): line is NotificationLineData {
  return line.kind === 'notification' && line.notification.kind === 'follow_request';
}

/** The follow request line keyed {@link key}; null when there is none. */
function requestKeyed(buffer: Buffer, key: string | null | undefined): NotificationLineData | null {
  return buffer.lines.filter(isFollowRequest).find((line) => line.key === key) ?? null;
}

/** The follow request line the window labelled {@link label}, in any case. */
export function requestForLabel(buffer: Buffer, label: string): NotificationLineData | null {
  return requestKeyed(buffer, idForLabel(buffer.labels, label));
}

/** The follow request line navigation stands on. */
export function selectedRequest(buffer: Buffer): NotificationLineData | null {
  return requestKeyed(buffer, buffer.selectedKey);
}
