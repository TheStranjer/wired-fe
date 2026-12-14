/**
 * Tests for /weights: its declaration and choices, the lines it prints, the
 * `connectedTimeline` gate, nobody signed in and `/as`. Changing and resetting
 * weights is in weights.set.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { command } from './weights';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import {
  ALL_WEIGHTS,
  BASE_WEIGHTS,
  serveWeights,
  weightsRegistry,
  weightsSession,
} from '../../test/weights';
import { availableCommands } from '../available';
import type { ChoiceContext } from '../choiceTypes';

const SUPPORTED = capabilitiesOn('wired', ['connectedTimeline']);

const UNSUPPORTED = capabilitiesOn('wired', []);

const CHOICES: ChoiceContext = { capabilities: SUPPORTED, state: initialAppState() };

const BASE_LINES = [
  'affinity 1 (0–3)',
  'social_proof 1.5 (0–3)',
  'velocity 2 (0–3)',
  'tag_affinity 0 (0–3)',
  'replies 3 (0–3)',
  'exploration 0.2 (0–0.5)',
  'out_of_network 0.7 (0–1)',
];

/** The words `/weights` offers after {@link given}. */
function offered(...given: string[]): readonly string[] {
  return (command.choices?.(given, CHOICES) ?? []).map((one) => one.word);
}

describe('/weights', () => {
  it('declares its name, grammar, summary and gate, without a hotkey', () => {
    expect(command.name).toBe('weights');
    expect(command.usage).toBe('/weights [reset | <name> <value>]');
    expect(command.summary).toBe('Read or change what ranks your Connected timeline');
    expect(command.requires).toBe('connectedTimeline');
    expect(command.bindings).toBeUndefined();
  });

  it('offers reset and every weight first, then nothing', () => {
    expect(offered()).toStrictEqual([
      'reset',
      'affinity',
      'social_proof',
      'velocity',
      'tag_affinity',
      'replies',
      'exploration',
      'out_of_network',
      'content',
      'visual',
    ]);
    expect(offered('affinity')).toStrictEqual([]);
  });

  it('describes each choice in its own words', () => {
    const described = (command.choices?.([], CHOICES) ?? []).map((one) => one.description);

    expect(described[0]).toBe('Put every weight back to its default');
    expect(described[1]).toBe('How much authors you interact with count');
  });

  it('prints all nine weights with their ranges', async () => {
    const calls = serveWeights(ALL_WEIGHTS);
    const run = weightsSession(SUPPORTED);

    await expect(run.run('')).resolves.toBe('');

    expect(run.printed()).toStrictEqual([...BASE_LINES, 'content 1 (0–3)', 'visual 0.5 (0–3)']);
    expect(calls.map((call) => call.method)).toStrictEqual(['GET']);
  });

  it('prints seven when the server has no similarity weights', async () => {
    serveWeights(BASE_WEIGHTS);
    const run = weightsSession(SUPPORTED);

    await run.run('');

    expect(run.printed()).toStrictEqual(BASE_LINES);
  });

  it('is hidden without connectedTimeline', () => {
    const scoped = (flags: Parameters<typeof capabilitiesOn>[1]) =>
      availableCommands(weightsRegistry(), {
        signedIn: true,
        capabilities: capabilitiesOn('wired', flags),
      });

    expect(scoped([]).byName.has('weights')).toBe(false);
    expect(scoped(['connectedTimeline']).byName.has('weights')).toBe(true);
  });

  it('refuses an instance without the Connected timeline, without a request', async () => {
    const calls = serveWeights(ALL_WEIGHTS);

    const failure = await weightsSession(UNSUPPORTED).run('');

    expect(failure).toBe("@lain's server (Wired) has no Connected timeline");
    expect(calls).toStrictEqual([]);
  });

  it('refuses with nobody signed in', async () => {
    const failure = await weightsSession(null, initialAppState()).run('');

    expect(failure).toBe('Not logged in. Type /connect');
  });

  it('acts as the active account, and as another through /as', async () => {
    const calls = serveWeights(ALL_WEIGHTS);
    const run = weightsSession(SUPPORTED);

    await run.run('');

    await expect(run.as('bob /weights')).resolves.toBe('');

    expect(calls.map((call) => call.auth)).toStrictEqual(['Bearer token', 'Bearer bob-token']);
  });
});
