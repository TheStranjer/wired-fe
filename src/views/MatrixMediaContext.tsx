/**
 * The Matrix session the media views load from. Authenticated media needs the
 * account's own homeserver and token, so whoever shows a room (or a media
 * window) mounts {@link MatrixMediaProvider} with that account's session and
 * every {@link MatrixImage} below it loads through it. Without a provider
 * there is no session and media shows its "unavailable" placeholder.
 */
import { createContext, use } from 'react';
import type { JSX, ReactNode } from 'react';

import type { MatrixSession } from '../api/matrix/request';

/** The session of the tree below, or null where there is none. */
const SessionContext = createContext<MatrixSession | null>(null);

/** Props of {@link MatrixMediaProvider}. */
export type MatrixMediaProviderProps = {
  readonly session: MatrixSession | null;
  readonly children: ReactNode;
};

/** Load Matrix media below {@link MatrixMediaProviderProps.children} as `session`'s account. */
export function MatrixMediaProvider(props: MatrixMediaProviderProps): JSX.Element {
  return <SessionContext value={props.session}>{props.children}</SessionContext>;
}

/** The session media loads through, or null when there is none. */
export function useMatrixMediaSession(): MatrixSession | null {
  return use(SessionContext);
}
