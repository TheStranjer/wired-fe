/**
 * The text of one Matrix room line (decision 15): the sanitized HTML body when
 * the message carried `org.matrix.custom.html` (`unsafeHtml`), the plain text
 * otherwise. The HTML only ever renders through {@link RemoteHtml}'s `matrix`
 * profile; this module never touches it. The profile leaves each inline
 * `<img>` as a `data-mxc` placeholder, and this view draws a {@link MatrixImage}
 * (authenticated media, ./useMatrixMedia) into the slot that replaces it. A
 * click on a `matrix.to` or `matrix:` link in the HTML opens it in the app
 * (WFE-387, ./matrixLinkClick).
 */
import { useCallback, useState } from 'react';
import type { JSX } from 'react';
import { createPortal } from 'react-dom';

import { MatrixImage } from './MatrixImage';
import { type InlineImage, claimInlineImages } from './matrixInlineImages';
import { matrixLinkClick } from './matrixLinkClick';
import { useMatrixLinkOpener } from './MatrixLinkContext';
import { IMAGE_THUMBNAIL } from './matrixMediaSize';
import type { MatrixLine } from '../matrix/lines/types';
import { RemoteHtml } from '../ui/RemoteHtml';

/** Props of {@link MatrixLineText}. */
export type MatrixLineTextProps = {
  readonly line: Pick<MatrixLine, 'text' | 'unsafeHtml'>;
};

/** The body of a Matrix line, inline: sanitized HTML when present, else the plain text. */
export function MatrixLineText({ line }: MatrixLineTextProps): JSX.Element {
  const [images, setImages] = useState<readonly InlineImage[]>([]);
  const claim = useCallback((root: HTMLSpanElement | null) => {
    setImages(root === null ? [] : claimInlineImages(root));
  }, []);
  const onLink = matrixLinkClick(useMatrixLinkOpener());
  if (line.unsafeHtml === null) {
    return <span>{line.text}</span>;
  }
  return (
    <span key={line.unsafeHtml} onAuxClickCapture={onLink} onClickCapture={onLink} ref={claim}>
      <RemoteHtml html={line.unsafeHtml} inline profile="matrix" />
      {images.map((image) =>
        createPortal(
          <MatrixImage
            alt={image.alt}
            height={image.height}
            mxc={image.mxc}
            thumbnail={IMAGE_THUMBNAIL}
            width={image.width}
          />,
          image.host,
          image.id,
        ),
      )}
    </span>
  );
}
