/**
 * Tests for /discover: its declaration and choices, the two lines it prints
 * for every consent and filter, its failures, the `connectedSettings` gate and
 * `/as`. The forms that change a preference are in discover.set.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { command } from './discover';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import {
  discoverRegistry,
  discoverSession,
  preferences,
  servePreferences,
} from '../../test/discover';
import { availableCommands } from '../available';
import { discoverChoices } from '../discoverChoices';

const SUPPORTED = capabilitiesOn('wired', ['connectedSettings']);

const UNSUPPORTED = capabilitiesOn('wired', []);

const FILTER_ON = 'Language filter: on, keeping en, de and posts with no language';

/** The words `/discover` offers after {@link given}. */
function offered(...given: string[]): readonly string[] {
  return discoverChoices(given).map((one) => one.word);
}

describe('/discover', () => {
  it('declares its name, grammar, summary and gate, without a hotkey', () => {
    expect(command.name).toBe('discover');
    expect(command.usage).toBe(
      '/discover [consent off|connected|learning | filter on|off | languages <codes>]',
    );
    expect(command.summary).toBe('Show or change how Connected uses what you read');
    expect(command.requires).toBe('connectedSettings');
    expect(command.bindings).toBeUndefined();
  });

  it('offers its forms, then what each takes', () => {
    expect(offered()).toStrictEqual(['consent', 'filter', 'languages']);
    expect(offered('consent')).toStrictEqual(['off', 'connected', 'learning']);
    expect(offered('filter')).toStrictEqual(['on', 'off']);
    expect(offered('languages')).toStrictEqual([]);
    expect(offered('consent', 'off')).toStrictEqual([]);
  });

  it.each([
    [null, "Connected: you haven't chosen yet; it works as connected until you do."],
    ['off', 'Connected: off. It is hidden and nothing about you is used for it.'],
    ['connected', 'Connected: on, ranked by your weights; nothing is logged.'],
    [
      'learning',
      'Connected: on and learning from what you read; kept 30 days, deletable any time by switching away.',
    ],
    ['device', 'Connected: ranked on your phone by Wired Droid.'],
  ])('prints consent %j and the filter', async (consent, line) => {
    servePreferences(preferences(consent));
    const run = discoverSession(SUPPORTED);

    await expect(run.run('')).resolves.toBe('');

    expect(run.printed()).toStrictEqual([line, FILTER_ON]);
  });

  it('says when the filter is off', async () => {
    servePreferences(preferences('off', false));
    const run = discoverSession(SUPPORTED);

    await run.run('');

    expect(run.printed()[1]).toBe('Language filter: off');
  });

  it.each(['', 'consent off'])('reports a server error for %j', async (args) => {
    servePreferences({ error: 'boom' }, 500);
    const run = discoverSession(SUPPORTED);

    const failure = await run.run(args);

    expect(failure).toContain("Couldn't read or change your Connected preferences: ");
    expect(failure).toContain('boom');
    expect(run.printed()).toStrictEqual([]);
  });

  it('is hidden without connectedSettings, and stays without the timeline', () => {
    const scoped = (flags: Parameters<typeof capabilitiesOn>[1]) =>
      availableCommands(discoverRegistry(), {
        signedIn: true,
        capabilities: capabilitiesOn('wired', flags),
      });

    expect(scoped(['connectedTimeline']).byName.has('discover')).toBe(false);
    expect(scoped(['connectedSettings']).byName.has('discover')).toBe(true);
  });

  it('refuses an instance without connectedSettings, without a request', async () => {
    const calls = servePreferences(preferences('off'));

    const failure = await discoverSession(UNSUPPORTED).run('');

    expect(failure).toBe("@lain's server (Wired) has no Connected settings");
    expect(calls).toStrictEqual([]);
  });

  it('refuses with nobody signed in', async () => {
    const failure = await discoverSession(null, initialAppState()).run('');

    expect(failure).toBe('Not logged in. Type /connect');
  });

  it('acts as the active account, and as another through /as', async () => {
    const calls = servePreferences(preferences('off'));
    const run = discoverSession(SUPPORTED);

    await run.run('');

    await expect(run.as('bob /discover')).resolves.toBe('');

    expect(calls.map((call) => call.auth)).toStrictEqual(['Bearer token', 'Bearer bob-token']);
  });
});
