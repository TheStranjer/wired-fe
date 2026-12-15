/**
 * `/admin` for a known admin with the admin scopes: it opens the admin window,
 * in the focused pane or where `--in` says.
 */
import { describe, expect, it } from 'vitest';

import { command } from './admin';
import { SCOPES, serveRole, signedIn } from '../../test/adminCommand';

describe('/admin opening the window', () => {
  it('opens the admin window at once for a known admin with the admin scopes', async () => {
    const role = serveRole({ is_admin: true });
    const { context, navigate, key } = signedIn({ isAdmin: true, scopes: SCOPES });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { kind: 'admin', accountKey: key, target: null },
      title: 'admin',
    });
    expect(role.requests()).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('places the window where --in says', async () => {
    serveRole({ is_admin: true });
    const { context, key } = signedIn({ isAdmin: true, scopes: SCOPES });

    const outcome = await command.run('--in float', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: {
        type: 'open',
        ref: { kind: 'admin', accountKey: key, target: null },
        title: 'admin',
      },
      placement: 'float',
    });
  });
});
