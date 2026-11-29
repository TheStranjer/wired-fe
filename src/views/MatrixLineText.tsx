/**
 * The text of one Matrix room line (decision 15): the sanitized HTML body when
 * the message carried `org.matrix.custom.html` (`unsafeHtml`), the plain text
 * otherwise. The HTML only ever renders through {@link RemoteHtml}'s `matrix`
 * profile; this module never touches it.
 */
import type { JSX } from 'react';

import type { MatrixLine } from '../matrix/lines/types';
import { RemoteHtml } from '../ui/RemoteHtml';

/** Props of {@link MatrixLineText}. */
export type MatrixLineTextProps = {
  readonly line: Pick<MatrixLine, 'text' | 'unsafeHtml'>;
};

/** The body of a Matrix line, inline: sanitized HTML when present, else the plain text. */
export function MatrixLineText({ line }: MatrixLineTextProps): JSX.Element {
  if (line.unsafeHtml === null) {
    return <span>{line.text}</span>;
  }
  return <RemoteHtml html={line.unsafeHtml} inline profile="matrix" />;
}
