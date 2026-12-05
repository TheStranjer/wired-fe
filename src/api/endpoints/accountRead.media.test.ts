/** Tests that the account statuses read sends `only_media` only when it is true. */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { accountStatuses } from './accountRead';
import { server } from '../../test/server';

const ORIGIN = 'https://wired.example';
const SESSION = { origin: ORIGIN, token: 'token' };

/** The query strings the statuses endpoint was asked with. */
function serve(): string[] {
  const asked: string[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/109/statuses`, ({ request }) => {
      asked.push(new URL(request.url).search);

      return HttpResponse.json([]);
    }),
  );
  return asked;
}

describe(accountStatuses, () => {
  it('sends only_media=true for onlyMedia', async () => {
    const asked = serve();

    await accountStatuses(SESSION, '109', { onlyMedia: true });

    expect(asked).toStrictEqual(['?only_media=true']);
  });

  it('omits only_media when onlyMedia is false', async () => {
    const asked = serve();

    await accountStatuses(SESSION, '109', { onlyMedia: false });

    expect(asked).toStrictEqual(['']);
  });
});
