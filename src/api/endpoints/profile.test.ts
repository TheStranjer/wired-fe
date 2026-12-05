// @vitest-environment node
/**
 * The profile endpoints over MSW with a recorded fixture per backend: the
 * `source` block read as plain text, a multipart update that holds only what
 * changed with indexed fields and files, and a refusal passed through.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { getOwnProfile, type ProfileChanges, updateCredentials } from './profile';
import { server } from '../../test/server';
import mastodon from '../fixtures/profile/mastodon.json';
import pleroma from '../fixtures/profile/pleroma.json';
import wired from '../fixtures/profile/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };
const SITE = [{ name: 'site', value: 'https://lain.example' }];

/** Answer verify_credentials with {@link body}. */
function serveProfile(body: object): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () => HttpResponse.json(body)),
  );
}

/** Send {@link changes} and answer the parts the server received, files by name and text. */
async function sent(changes: ProfileChanges): Promise<readonly (readonly [string, string])[]> {
  const parts: [string, string][] = [];
  server.use(
    http.patch(`${ORIGIN}/api/v1/accounts/update_credentials`, async ({ request }) => {
      expect(request.headers.get('Authorization')).toBe('Bearer secret');
      expect(request.headers.get('Content-Type')).toMatch(/^multipart\/form-data/u);

      for (const [name, value] of await request.formData()) {
        parts.push([
          name,
          typeof value === 'string' ? value : `${value.name}:${await value.text()}`,
        ]);
      }
      return HttpResponse.json(wired);
    }),
  );
  const result = await updateCredentials(SESSION, changes);

  expect(result.ok).toBe(true);

  return parts;
}

describe(getOwnProfile, () => {
  it.each([
    ['wired', wired, { note: 'present **day**', fields: SITE, discoverable: true }],
    ['mastodon', mastodon, { note: 'present day', fields: SITE, discoverable: false }],
    ['pleroma', pleroma, { note: 'present day', fields: [], discoverable: false }],
  ])('reads the plain source of a %s account', async (_backend, fixture, source) => {
    serveProfile(fixture);

    const result = await getOwnProfile(SESSION);

    expect(result.ok && result.value.source).toStrictEqual(source);
    expect(result.ok && result.value.account.note).toBe(fixture.note);
  });

  it('defaults an empty source block to the account’s own discoverability', async () => {
    serveProfile({ ...mastodon, discoverable: true, source: { note: null, pleroma: {} } });

    const result = await getOwnProfile(SESSION);

    expect(result.ok && result.value.source).toStrictEqual({
      note: '',
      fields: [],
      discoverable: true,
    });
  });

  it('refuses an answer without a source block', async () => {
    serveProfile({ ...wired, source: undefined });

    const result = await getOwnProfile(SESSION);

    expect(result.ok).toBe(false);
  });
});

describe(updateCredentials, () => {
  it('sends only the keys it was given', async () => {
    await expect(sent({ note: 'hello', locked: false })).resolves.toStrictEqual([
      ['note', 'hello'],
      ['locked', 'false'],
    ]);
  });

  it('sends every key, indexed fields and the files', async () => {
    const parts = await sent({
      displayName: 'Lain',
      bot: true,
      discoverable: true,
      avatar: new File(['a'], 'a.png', { type: 'image/png' }),
      header: new File(['h'], 'h.png', { type: 'image/png' }),
      fields: [...SITE, { name: 'pronouns', value: 'she' }],
    });

    expect(parts).toStrictEqual([
      ['display_name', 'Lain'],
      ['bot', 'true'],
      ['discoverable', 'true'],
      ['avatar', 'a.png:a'],
      ['header', 'h.png:h'],
      ['fields_attributes[0][name]', 'site'],
      ['fields_attributes[0][value]', 'https://lain.example'],
      ['fields_attributes[1][name]', 'pronouns'],
      ['fields_attributes[1][value]', 'she'],
    ]);
  });

  it('clears the fields with one blank row', async () => {
    await expect(sent({ fields: [] })).resolves.toStrictEqual([
      ['fields_attributes[0][name]', ''],
      ['fields_attributes[0][value]', ''],
    ]);
  });

  it('surfaces a 422 with the server’s message', async () => {
    server.use(
      http.patch(`${ORIGIN}/api/v1/accounts/update_credentials`, () =>
        HttpResponse.json({ error: 'Too many fields' }, { status: 422 }),
      ),
    );

    const result = await updateCredentials(SESSION, { note: 'x' });

    expect(result).toStrictEqual({
      ok: false,
      error: { kind: 'http', status: 422, message: 'Too many fields' },
    });
  });
});
