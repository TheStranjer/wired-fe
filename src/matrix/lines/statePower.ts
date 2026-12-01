/**
 * `m.room.power_levels` as a line: what changed against the levels before
 * (`prev_content`), as short phrases: users promoted or demoted, the default
 * levels, the action levels and the per-event levels. The first power-levels
 * event of a room has nothing before it and reads as the room being set up.
 */
import type { StateContent, StateContext, StateHandler } from './stateTypes';
import { t } from '../../i18n/translate';
import { isRecord } from '../../lib/guards';
import { displayNameFor } from '../../state/matrixMembersNames';

/** The top-level levels of `m.room.power_levels` that are numbers, with the spec's defaults. */
const SETTINGS: ReadonlyMap<string, number> = new Map([
  ['events_default', 0],
  ['state_default', 50],
  ['invite', 0],
  ['kick', 50],
  ['ban', 50],
  ['redact', 50],
]);

/** A level as the wire writes it: a finite number, else undefined. */
function levelOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** A map of `content[key]`; empty when it is missing or malformed. */
function mapOf(content: StateContent, key: string): Readonly<Record<string, unknown>> {
  const map = content[key];
  return isRecord(map) && !Array.isArray(map) ? map : {};
}

/** The level `userId` has under {@link content}: its own, else `users_default`, else 0. */
function levelIn(content: StateContent, userId: string): number {
  return levelOf(mapOf(content, 'users')[userId]) ?? levelOf(content['users_default']) ?? 0;
}

/** The keys of the `key` map in either content, each once. */
function keysOf(next: StateContent, before: StateContent, key: string): readonly string[] {
  return [...new Set([...Object.keys(mapOf(next, key)), ...Object.keys(mapOf(before, key))])];
}

/** One user's change: "Name from 0 to 50", or null when the level is the same. */
function userChange(context: StateContext, userId: string): string | null {
  const from = levelIn(context.prev, userId);
  const to = levelIn(context.event.content, userId);
  const name = displayNameFor(context.members, userId);
  return from === to ? null : t('matrix.state_power_user', { name, from, to });
}

/** A level to show: its number, or the word for "not set". */
function shown(level: number | undefined): string | number {
  return level ?? t('matrix.state_power_unset');
}

/** One default or action level's change, or null when it is the same. */
function settingChange(
  context: StateContext,
  [setting, dflt]: readonly [string, number],
): string | null {
  const from = levelOf(context.prev[setting]) ?? dflt;
  const to = levelOf(context.event.content[setting]) ?? dflt;
  return from === to ? null : t('matrix.state_power_setting', { setting, from, to });
}

/** One event type's level change (`events`), or null when it is the same. */
function eventChange(context: StateContext, type: string): string | null {
  const from = levelOf(mapOf(context.prev, 'events')[type]);
  const to = levelOf(mapOf(context.event.content, 'events')[type]);
  return from === to
    ? null
    : t('matrix.state_power_event', { type, from: shown(from), to: shown(to) });
}

/** Every change between the levels before and after, as phrases. */
function changesOf(context: StateContext): readonly string[] {
  const { prev, event } = context;
  return [
    ...keysOf(event.content, prev, 'users').map((id) => userChange(context, id)),
    ...[...SETTINGS].map((setting) => settingChange(context, setting)),
    ...keysOf(event.content, prev, 'events').map((type) => eventChange(context, type)),
  ].filter((change) => change !== null);
}

/** The power levels changed, listing what changed; the room's first levels are "set". */
export const powerText: StateHandler = (context) => {
  if (Object.keys(context.prev).length === 0) {
    return t('matrix.state_power_levels_set', { by: context.by });
  }
  const changes = changesOf(context);
  return changes.length === 0
    ? t('matrix.state_power_levels', { by: context.by })
    : t('matrix.state_power_levels_users', { by: context.by, changes: changes.join(', ') });
};
