/**
 * The attachment lines of a docked box (WFE-289): the compact MediaLines over
 * the box's own media.
 */
import type { JSX } from 'react';

import { MediaLines } from './MediaLines';
import type { useComposerMedia } from './useComposerMedia';

/** The attach button and rows of `media`, drawn for a lines or a card window. */
export function BoxMedia(props: {
  readonly media: ReturnType<typeof useComposerMedia>;
  readonly lines: boolean;
}): JSX.Element {
  const { media, lines } = props;
  return (
    <MediaLines
      compact
      items={media.items}
      lines={lines}
      onDescribe={media.describe}
      onFiles={media.add}
      onRemove={media.remove}
    />
  );
}
