/**
 * Tests for the forms of /discover that change a preference: each sends only
 * its key and prints what changed, and what cannot be sent is refused without
 * a request.
 */
import { describe, expect, it } from 'vitest';

import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { discoverSession, preferences, servePreferences } from '../../test/discover';

const USAGE = '/discover [consent off|connected|learning | filter on|off | languages <codes>]';

const SUPPORTED = capabilitiesOn('wired', ['connectedSettings']);

/** A form as typed, the body it sends, the server's answer and the line it prints. */
const CHANGES = [
  {
    args: 'consent off',
    body: { consent: 'off' },
    answer: preferences('off'),
    line: 'Connected: off.',
  },
  {
    args: 'CONSENT Connected',
    body: { consent: 'connected' },
    answer: preferences('connected'),
    line: 'Connected: on,',
  },
  {
    args: 'consent learning',
    body: { consent: 'learning' },
    answer: preferences('learning'),
    line: 'Connected: on and',
  },
  {
    args: 'filter on',
    body: { language_filter: { enabled: true } },
    answer: preferences('off'),
    line: 'Language filter: on, keeping en, de',
  },
  {
    args: 'filter off',
    body: { language_filter: { enabled: false } },
    answer: preferences('off', false),
    line: 'Language filter: off',
  },
  {
    args: 'languages JA, en ja',
    body: { language_filter: { languages: ['ja', 'en'] } },
    answer: preferences('off', true, ['ja', 'en']),
    line: 'Language filter: on, keeping ja, en',
  },
];

describe('/discover consent, filter and languages', () => {
  it.each(CHANGES)('$args sends its key and prints the result', async (change) => {
    const calls = servePreferences(change.answer);
    const run = discoverSession(SUPPORTED);

    await expect(run.run(change.args)).resolves.toBe('');

    expect(calls.map((call) => [call.method, call.body])).toStrictEqual([['PUT', change.body]]);
    expect(run.printed()).toStrictEqual([expect.stringContaining(change.line)]);
  });

  it.each([
    ['consent device', 'Choose off, connected or learning.'],
    ['consent always', 'Choose off, connected or learning.'],
    ['languages e1', 'e1 is not a language code like en or deu.'],
    ['languages', 'Name at least one language, like en,de.'],
    [
      'languages aa ab ac ad ae af ag ah ai aj ak al am an ao ap aq ar as at au',
      'At most 20 languages.',
    ],
    ['consent', USAGE],
    ['consent off now', USAGE],
    ['filter', USAGE],
    ['filter maybe', USAGE],
    ['nonsense', USAGE],
  ])('refuses %j without a request', async (args, message) => {
    const calls = servePreferences(preferences('off'));

    await expect(discoverSession(SUPPORTED).run(args)).resolves.toBe(message);

    expect(calls).toStrictEqual([]);
  });
});
