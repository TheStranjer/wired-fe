/**
 * Tests for the argument choices of `/help` (WFE-487): the topic pages, each
 * described, in step with the topics the command prints, and nothing after
 * the topic.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as help } from './defs/help';
import { HELP_TOPICS } from './helpTopics';
import { buildRegistry } from './registry';
import { compareWords } from '../lib/words';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real `/help`. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([help]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/help choices', () => {
  it('offers exactly the topics of /help, in any case', () => {
    expect(candidates('/help ')).toStrictEqual(
      HELP_TOPICS.map((topic) => topic.name).toSorted(compareWords),
    );
    expect(candidates('/h LA')).toStrictEqual(['layout']);
  });

  it('offers nothing after the topic', () => {
    expect(candidates('/help sync ')).toStrictEqual([]);
  });

  it('describes each topic', () => {
    expect(describedRow(PROVIDER, 'layout', '/help ').description).toBe(
      'Panes, floats, desktops and the keys that move them',
    );
    expect(describedRow(PROVIDER, 'feeds', '/help ').description).toBe(
      'How feeds and their sources work',
    );
    expect(describedRow(PROVIDER, 'sync', '/help ').description).toBe('How the synced desk works');
  });
});
