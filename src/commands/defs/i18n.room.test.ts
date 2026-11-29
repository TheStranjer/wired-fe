/**
 * The i18n sweep of the Matrix room commands (WFE-373, decision 19): the
 * summary, usage and success line of `/invite`, `/kick`, `/ban`, `/unban` and
 * `/topic` come from the catalog. The fake language marks every message of
 * `commands.defs` with `§ `, so a string without the mark is a literal.
 */
import { describe, expect, it } from 'vitest';

import { command as ban } from './ban';
import { command as invite } from './invite';
import { command as kick } from './kick';
import { command as topic } from './topic';
import { command as unban } from './unban';
import { markCommandMessages } from '../../test/markedLocale';
import { CREATED_BY_ME, OTHER, homeserver, roomContext } from '../../test/roomCommand';
import type { CommandDefinition } from '../types';

const COMMANDS: readonly CommandDefinition[] = [invite, kick, ban, unban, topic];

describe('the Matrix room commands in the language in use', () => {
  it.each(COMMANDS)('reads the summary and usage of /$name from the catalog', (definition) => {
    markCommandMessages();

    expect(definition.summary).toMatch(/^§ ./u);
    expect(definition.usage).toMatch(/^§ \//u);
  });

  it.each([invite, kick, ban, unban])(
    'reads what /$name printed from the catalog',
    async (definition) => {
      markCommandMessages();
      homeserver();
      const { context, print } = roomContext({ state: [CREATED_BY_ME] });

      await definition.run(OTHER, context);

      expect(print).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^§ /u));
    },
  );

  it('reads what /topic printed from the catalog', async () => {
    markCommandMessages();
    homeserver(200, { event_id: '$topic' });
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    await topic.run('new', context);

    expect(print).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^§ /u));
  });
});
