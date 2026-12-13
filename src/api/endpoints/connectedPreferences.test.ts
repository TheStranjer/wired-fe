/**
 * Tests for the Connected preferences endpoint over the shared MSW server:
 * every consent value and the defaults are read, a PUT holds only the given
 * keys in snake_case, and a refusal passes through.
 */
import { describe, expect, it } from 'vitest';

import { type PreferencesPatch, getPreferences, putPreferences } from './connectedPreferences';
import { ok } from '../../lib/result';
import { preferences, servePreferences } from '../../test/discover';

const SESSION = { origin: 'https://wired.example', token: 'secret' };

describe(getPreferences, () => {
  it.each([null, 'off', 'connected', 'learning', 'device'])('reads consent %j', async (consent) => {
    const calls = servePreferences(preferences(consent, false, ['ja']));

    await expect(getPreferences(SESSION)).resolves.toStrictEqual(
      ok({ consent, languageFilter: { enabled: false, languages: ['ja'] } }),
    );
    expect(calls).toStrictEqual([{ method: 'GET', body: null, auth: 'Bearer secret' }]);
  });

  it('falls back to the server’s defaults for what is left out', async () => {
    servePreferences({});

    await expect(getPreferences(SESSION)).resolves.toStrictEqual(
      ok({ consent: null, languageFilter: { enabled: true, languages: [] } }),
    );
  });

  it('fills in a language filter’s missing keys', async () => {
    servePreferences({ language_filter: {} });

    await expect(getPreferences(SESSION)).resolves.toStrictEqual(
      ok({ consent: null, languageFilter: { enabled: true, languages: [] } }),
    );
  });

  it('refuses a consent it does not know', async () => {
    servePreferences(preferences('everything'));

    await expect(getPreferences(SESSION)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'parse' },
    });
  });
});

describe(putPreferences, () => {
  it.each<[PreferencesPatch, unknown]>([
    [{ consent: 'learning' }, { consent: 'learning' }],
    [{ languageFilter: { enabled: false } }, { language_filter: { enabled: false } }],
    [{ languageFilter: { languages: ['de'] } }, { language_filter: { languages: ['de'] } }],
    [{}, {}],
  ])('sends %j as %j', async (patch, body) => {
    const calls = servePreferences(preferences('off'));

    await expect(putPreferences(SESSION, patch)).resolves.toMatchObject({
      ok: true,
      value: { consent: 'off' },
    });
    expect(calls).toStrictEqual([{ method: 'PUT', body, auth: 'Bearer secret' }]);
  });

  it('passes a 422 through', async () => {
    servePreferences({ error: 'consent must be off, connected, learning or device' }, 422);

    await expect(putPreferences(SESSION, { consent: 'off' })).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 422 },
    });
  });
});
