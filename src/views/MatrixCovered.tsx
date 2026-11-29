/**
 * The sensitive cover of Matrix media: the same solid block a post's
 * attachments sit behind (decision 15). While it is shut its children are not
 * mounted, so nothing is fetched from the homeserver until the reader opens it.
 */
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { Cover } from '../ui/MediaGrid';

/** Props of {@link MatrixCovered}. */
export type MatrixCoveredProps = {
  /** Whether the media is hidden until the reader opens it. */
  readonly sensitive: boolean;
  readonly children: ReactNode;
};

/** `children`, behind the cover when `sensitive` and not yet opened. */
export function MatrixCovered(props: MatrixCoveredProps): JSX.Element {
  const [opened, setOpened] = useState(false);
  if (props.sensitive && !opened) {
    return (
      <Cover
        onShow={() => {
          setOpened(true);
        }}
      />
    );
  }
  return <>{props.children}</>;
}
