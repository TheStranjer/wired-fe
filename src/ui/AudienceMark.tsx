/**
 * The audience mark of a post that is not public: a glyph with the plain words
 * as its title and its hidden text. A card draws the pixel glyph (decision 20);
 * a line, and `local`, which has none, draw the text glyph.
 */
import type { JSX } from 'react';

import { Glyph } from './Glyph';
import type { GlyphName } from './glyphs';
import styles from './PostMeta.module.css';
import { useT } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';

/** The audiences that are not the whole wired. */
type Restricted = 'unlisted' | 'private' | 'direct' | 'local';

/** How an audience shows: its glyphs, and the words the title and the hidden text give. */
type Audience = {
  readonly glyph: string;
  readonly glyphName?: GlyphName;
  readonly label: MessageKey;
};

/** The glyphs and the words of each restricted audience. */
const AUDIENCE: Record<Restricted, Audience> = {
  unlisted: {
    glyph: '~',
    glyphName: 'visibilityUnlisted',
    label: 'ui.post_meta.audience_unlisted',
  },
  private: { glyph: '🔒', glyphName: 'visibilityPrivate', label: 'ui.post_meta.audience_private' },
  direct: { glyph: '✉', glyphName: 'visibilityDirect', label: 'ui.post_meta.audience_direct' },
  local: { glyph: '◌', label: 'ui.post_meta.audience_local' },
};

/** The mark of {@link Restricted} audience `visibility`. */
export function AudienceMark(props: {
  readonly visibility: Restricted;
  readonly card: boolean;
}): JSX.Element {
  const audience = AUDIENCE[props.visibility];
  const label = useT()(audience.label);
  const pixel = props.card ? audience.glyphName : undefined;
  return (
    <span className={styles[pixel === undefined ? 'visibility' : 'pixel']} title={label}>
      <span className={styles['visuallyHidden']}>{label}</span>
      {pixel === undefined ? (
        <span aria-hidden="true">{audience.glyph}</span>
      ) : (
        <Glyph name={pixel} />
      )}
    </span>
  );
}
