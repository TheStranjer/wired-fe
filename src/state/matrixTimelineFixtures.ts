/** Builders for the Matrix timeline tests: events as `/sync` and `/messages` list them. */
import type { TimelineEvent } from './matrixTimelineTypes';

/** A text message event `id`, optionally the server's copy of the echo `txnId`. */
export function message(id: string, txnId?: string, body = id): TimelineEvent {
  return {
    event_id: id,
    type: 'm.room.message',
    sender: '@lain:wired.example',
    origin_server_ts: 1,
    content: { msgtype: 'm.text', body },
    ...(txnId === undefined ? {} : { unsigned: { transaction_id: txnId } }),
  };
}

/** The events `ids` as messages. */
export function messages(...ids: readonly string[]): TimelineEvent[] {
  return ids.map((id) => message(id));
}
