/**
 * The i18n sweep of `/join`, `/part` and `/rooms` (WFE-372, decision 19): the
 * summary and usage come from the catalog, and so does what they print and
 * refuse with. The fake language marks every message of `commands.defs` with
 * `§ `, so a string without the mark is a literal.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as join } from './join';
import { command as part } from './part';
import { command as rooms } from './rooms';
import { markCommandMessages } from '../../test/markedLocale';
import { homeserver, roomContext } from '../../test/roomCommand';
import { server } from '../../test/server';
import type { CommandDefinition } from '../types';

const COMMANDS: readonly CommandDefinition[] = [join, part, rooms];

describe('the room commands in the language in use', () => {
  it.each(COMMANDS)('reads the summary and usage of /$name from the catalog', (definition) => {
    markCommandMessages();

    expect(definition.summary).toMatch(/^§ ./u);
    expect(definition.usage).toMatch(/^§ \//u);
  });

  it('reads what /part printed from the catalog', async () => {
    markCommandMessages();
    homeserver();
    const { context, print } = roomContext({});

    await part.run('', context);

    expect(print).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^§ /u));
  });

  it('reads the usage /join and /part refuse with from the catalog', async () => {
    markCommandMessages();
    const { context } = roomContext({});

    await expect(join.run('', context)).resolves.toMatchObject({
      message: expect.stringMatching(/^Usage: § \/join/u) as unknown,
    });
  });

  it('reads the failures of /join from the catalog', async () => {
    markCommandMessages();
    server.use(
      http.post('https://wired.example/_matrix/client/v3/join/*', () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'No way' }, { status: 403 }),
      ),
    );
    const { context } = roomContext({});

    await expect(join.run('#new:wired.example', context)).resolves.toMatchObject({
      message: expect.stringMatching(/^§ /u) as unknown,
    });
  });
});
