/** Tests for `/compose --at`: the time goes into the composer's schedule field. */
import { describe, expect, it } from 'vitest';

import { command } from './compose';
import { composerFields } from '../../state/composerActions';
import { type AppAction, appReducer } from '../../state/reducer';
import { SCHEDULE_LAIN, scheduleContext, scheduleState } from '../../test/scheduled';
import { activeWindow } from '../../windows/model';

/** Run `/compose` with {@link args} signed in as lain; the state it left and how it went. */
async function run(args: string) {
  let state = scheduleState();
  const dispatch = (action: AppAction): void => {
    state = appReducer(state, action);
  };
  const context = scheduleContext(state, dispatch, () => undefined);
  const outcome = await command.run(args, { ...context, placedByCaller: true });
  return { outcome, state };
}

describe('/compose --at', () => {
  it("sets the composer's time beside its text", async () => {
    const { state } = await run('hello --at +2h');

    expect(activeWindow(state.windows).ref.accountKey).toBe(SCHEDULE_LAIN.key);
    expect(composerFields(state, activeWindow(state.windows).id)).toMatchObject({
      text: 'hello',
      scheduleAt: '2026-12-05T11:00',
    });
  });

  it('refuses a time it cannot read, opening nothing', async () => {
    const { outcome, state } = await run('--at whenever');

    expect(outcome.ok).toBe(false);
    expect(state.windows.windows).toHaveLength(1);
  });
});
