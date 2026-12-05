/**
 * What a scrobble form may send (decision 23): the field limits, and the
 * draft its typed fields stand for. Pure.
 */

import type { ScrobbleAudience, ScrobbleForm, TrackText } from './scrobbleForm';
import type { ScrobbleDraft } from '../api/endpoints/scrobbles';
import { isValidLength, parseLength } from '../lib/trackLength';
import { webUrl } from '../lib/webUrl';

/** The longest title a listen may have. */
export const TITLE_MAX = 255;

/** The form shows the title's counter once it is longer than this. */
export const TITLE_COUNTED_FROM = 200;

/** How a link has to start. */
const WEB_PREFIX = /^https?:\/\//iu;

/** The characters of {@link title} that count against {@link TITLE_MAX}. */
export function titleLength(title: string): number {
  return Array.from(title.trim()).length;
}

/** Whether {@link link} is blank or an http(s) address. */
export function isValidLink(link: string): boolean {
  const text = link.trim();
  return text === '' || (WEB_PREFIX.test(text) && webUrl(text) !== null);
}

/** Whether {@link form} may be sent: every field valid and no send in flight. */
export function canSend(form: ScrobbleForm): boolean {
  const length = titleLength(form.title);
  return (
    !form.sending &&
    length > 0 &&
    length <= TITLE_MAX &&
    isValidLength(form.length) &&
    isValidLink(form.link)
  );
}

/** The listen the fields stand for; blank optional ones are left out when it is posted. */
export function listenDraft(track: TrackText, visibility: ScrobbleAudience): ScrobbleDraft {
  const lengthMs = parseLength(track.length);
  return {
    title: track.title.trim(),
    artist: track.artist.trim(),
    album: track.album.trim(),
    externalLink: track.link.trim(),
    ...(lengthMs === null ? {} : { lengthMs }),
    visibility,
  };
}
