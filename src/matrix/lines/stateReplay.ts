/**
 * What each state event replaced, for the events a server sent no
 * `unsigned.prev_content` with: the timeline is in order, so the latest
 * earlier event of the same type and state key holds what the state was.
 */
import type { StateContent } from './stateTypes';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/**
 * The content each state event of {@link events} replaced, by event id: its
 * own `unsigned.prev_content` when it has one, else the content of the
 * earlier event of the same type and state key. An event with neither (the
 * first of its kind seen) is absent.
 */
export function priorContents(events: readonly TimelineEvent[]): ReadonlyMap<string, StateContent> {
  const latest = new Map<string, StateContent>();
  const prior = new Map<string, StateContent>();
  for (const event of events) {
    if (event.state_key !== undefined) {
      const key = JSON.stringify([event.type, event.state_key]);
      const before = event.unsigned?.prev_content ?? latest.get(key);
      if (before !== undefined) {
        prior.set(event.event_id, before);
      }
      latest.set(key, event.content);
    }
  }
  return prior;
}
