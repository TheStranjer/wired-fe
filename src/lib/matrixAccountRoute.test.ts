/**
 * Tests for the `#/matrix/account?...` route parser (WFE-356).
 */
import { describe, expect, it } from 'vitest';

import { parseMatrixAccountRoute } from './matrixAccountRoute';

describe(parseMatrixAccountRoute, () => {
  it('reads the action', () => {
    expect(parseMatrixAccountRoute('#/matrix/account?action=org.matrix.profile')).toStrictEqual({
      action: 'org.matrix.profile',
      deviceId: null,
    });
  });

  it('reads the device id of a device action', () => {
    const hash = '#/matrix/account?action=org.matrix.session_view&device_id=AB%2FC';

    expect(parseMatrixAccountRoute(hash)).toStrictEqual({
      action: 'org.matrix.session_view',
      deviceId: 'AB/C',
    });
  });

  it('keeps an action it does not know', () => {
    expect(parseMatrixAccountRoute('#/matrix/account?action=nope')).toStrictEqual({
      action: 'nope',
      deviceId: null,
    });
  });

  it.each(['#/matrix/account', '#/matrix/account?', '#/matrix/account?action=&device_id='])(
    'shows the sessions list when %j names no action',
    (hash) => {
      expect(parseMatrixAccountRoute(hash)).toStrictEqual({
        action: 'org.matrix.sessions_list',
        deviceId: null,
      });
    },
  );

  it.each(['', '#/matrix/accounts', '#/matrix/account/x', '#/oauth/authorize?a=b', '#/@lain'])(
    'is not the route %j',
    (hash) => {
      expect(parseMatrixAccountRoute(hash)).toBeNull();
    },
  );
});
