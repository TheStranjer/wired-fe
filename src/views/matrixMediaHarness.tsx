/**
 * Test fixtures for the Matrix media views: the session provider around a
 * tree, and the media of a line. Kept beside the views because it needs the
 * `views` and `matrix` layers, which `src/test` may not import; the homeserver
 * and object-URL stubs are in `src/test/matrixMedia.ts`.
 */
import type { JSX, ReactNode } from 'react';

import { MatrixMediaProvider } from './MatrixMediaContext';
import type { MatrixSession } from '../api/matrix/request';
import type { MatrixMedia } from '../matrix/lines/types';

/** The account's session on the test homeserver. */
const MEDIA_SESSION: MatrixSession = { baseUrl: 'https://hs.example', token: 'tok' };

/** {@link ui} inside the account's session. */
export function withSession(ui: ReactNode): JSX.Element {
  return <MatrixMediaProvider session={MEDIA_SESSION}>{ui}</MatrixMediaProvider>;
}

/** The media of a Matrix line of {@link kind}, with {@link extras} over its defaults. */
export function lineMedia(kind: MatrixMedia['kind'], extras: Partial<MatrixMedia>): MatrixMedia {
  return {
    kind,
    url: `mxc://hs.example/${kind}`,
    name: `${kind}.bin`,
    mimetype: null,
    size: null,
    width: null,
    height: null,
    thumbnailUrl: null,
    ...extras,
  };
}
