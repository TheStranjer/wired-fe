/**
 * Tests for /less: the selected or labelled post goes to the server, a boost as
 * its original, and then leaves every `connected` window; a refusal removes
 * nothing, and the command exists only where there is a Connected timeline.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './less';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { t } from '../../i18n/translate';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { LAIN } from '../../test/bookmarkDesk';
import { fakeCommandContext } from '../../test/commandContext';
import {
  BOB_CONNECTED_ID,
  connectedDesk,
  HOME_ID,
  LAIN_CONNECTED_ID,
  lineKeys,
} from '../../test/connectedDesk';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { availableCommands } from '../available';
import { buildRegistry } from '../registry';
import type { CommandContext, Registry } from '../types';

/** Answer show_less with {@link code}; returns the bodies sent. */
function serve(code = 200): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${LAIN.origin}/api/v1/wired/timelines/connected/show_less`, async ({ request }) => {
      bodies.push(await request.json());

      return HttpResponse.json(code === 200 ? {} : { error: 'Record not found' }, {
        status: code,
      });
    }),
  );
  return bodies;
}

/** The registry of this command alone. */
function alone(): Registry {
  const built = buildRegistry([command]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** A context over {@link state}. */
function contextOver(state: AppState): CommandContext {
  return fakeCommandContext({ state, windows: state.windows, dispatch: vi.fn() });
}

/** {@link state} with the post `post:7` selected in the front window. */
function selecting(state: AppState): AppState {
  return appReducer(state, { type: 'select', windowId: LAIN_CONNECTED_ID, key: 'post:7' });
}

/** The state after everything {@link context} dispatched. */
function after(context: CommandContext): AppState {
  return vi
    .mocked(context.dispatch)
    .mock.calls.reduce((state, [action]) => appReducer(state, action), context.state);
}

describe('/less', () => {
  it('declares its name, grammar, hotkey and the flag it needs', () => {
    expect(command.name).toBe('less');
    expect(command.usage).toBe('/less [label]');
    expect(command.summary).toBe('Show fewer posts like this one in your Connected timeline');
    expect(command.requires).toBe('connectedTimeline');
    expect(command.bindings).toStrictEqual([{ mode: 'navigation', chord: 'Shift+z', args: '' }]);
  });

  it('sends the selected post and takes it off every connected window', async () => {
    const bodies = serve();
    const context = contextOver(selecting(connectedDesk([status('7')])));

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    const state = after(context);

    expect(bodies).toStrictEqual([{ status_id: '7' }]);
    expect(lineKeys(state, LAIN_CONNECTED_ID)).toStrictEqual([]);
    expect(lineKeys(state, BOB_CONNECTED_ID)).toStrictEqual([]);
    expect(lineKeys(state, HOME_ID)).toStrictEqual(['post:7']);
  });

  it('says it was done, for the post a label names', async () => {
    const bodies = serve();
    const context = contextOver(connectedDesk([status('8'), status('7')]));

    await command.run('a0', context);

    expect(bodies).toStrictEqual([{ status_id: '7' }]);
    expect(context.print).toHaveBeenCalledWith(
      'Connected will show you fewer posts like that one.',
    );
  });

  it('sends the original of a boost', async () => {
    const bodies = serve();
    const context = contextOver(connectedDesk([status('9', { reblog: status('7') })]));

    await command.run('a0', context);

    expect(bodies).toStrictEqual([{ status_id: '7' }]);
    expect(lineKeys(after(context), LAIN_CONNECTED_ID)).toStrictEqual([]);
  });

  it('fails with the server’s error and removes nothing', async () => {
    serve(404);
    const context = contextOver(selecting(connectedDesk([status('7')])));

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: expect.stringMatching(/^Couldn't tell Connected to show less: ./u) as unknown,
    });
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.print).not.toHaveBeenCalled();
  });

  it('asks for a post when none is selected', async () => {
    const context = contextOver(connectedDesk([status('7')]));

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: t('commands.select_post_first'),
    });

    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('is hidden where there is no Connected timeline', () => {
    const registry = alone();

    const lacking = availableCommands(registry, {
      signedIn: true,
      capabilities: MASTODON_CAPABILITIES,
    });
    const having = availableCommands(registry, {
      signedIn: true,
      capabilities: WIRED_CAPABILITIES,
    });

    expect(lacking.byName.has('less')).toBe(false);
    expect(having.byName.has('less')).toBe(true);
  });
});
