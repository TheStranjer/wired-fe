/**
 * Authenticated media (client-server API `authed-content-repo.yaml`):
 * `GET /_matrix/client/v1/media/download/{server}/{mediaId}` and
 * `GET /_matrix/client/v1/media/thumbnail/{server}/{mediaId}`. The bytes need
 * the account's bearer token, which an `<img src>` cannot send, so
 * {@link fetchMedia} returns them as a `Blob` for the caller to show through an
 * object URL. The `mxc://` URI is validated first (`src/lib/mxc`).
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixSession, failure, send } from './request';
import { t } from '../../i18n/translate';
import { parseMxc } from '../../lib/mxc';
import { type Result, err, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { rejectionError } from '../failure';

/** A server-made thumbnail: the size asked for and how the image is fitted to it. */
export type MediaThumbnail = {
  readonly w: number;
  readonly h: number;
  /** `crop` fills the box, `scale` fits inside it. */
  readonly method: 'crop' | 'scale';
};

/** What to ask {@link fetchMedia} for. */
export type MediaOptions = {
  /** A thumbnail of the media instead of the full file. */
  readonly thumbnail?: MediaThumbnail;
  /** A signal that cancels the request, yielding the `aborted` error. */
  readonly signal?: AbortSignal | undefined;
};

/** The body of a successful answer as a blob, or the failure of reading it. */
async function readBlob(response: Response): Promise<Result<Blob, ApiError>> {
  try {
    return ok(await response.blob());
  } catch (error) {
    return err(rejectionError(error));
  }
}

/**
 * Fetches the file `mxc` names from the session's homeserver, or its thumbnail
 * when {@link MediaOptions.thumbnail} is set. An invalid URI is a `parse`
 * error and sends nothing; a homeserver refusal is the `matrix` error. Never
 * throws.
 */
export async function fetchMedia(
  session: MatrixSession,
  mxc: string,
  options: MediaOptions = {},
): Promise<Result<Blob, ApiError>> {
  const parsed = parseMxc(mxc);
  if (parsed === null) {
    return err({ kind: 'parse', message: t('api.invalid_mxc', { uri: mxc }) });
  }
  const { thumbnail } = options;
  const sent = await send(session, {
    method: 'GET',
    path: joinPath(
      'v1',
      'media',
      thumbnail === undefined ? 'download' : 'thumbnail',
      parsed.server,
      parsed.mediaId,
    ),
    query: { width: thumbnail?.w, height: thumbnail?.h, method: thumbnail?.method },
    signal: options.signal,
    schema: v.never(),
  });
  if (!sent.ok) {
    return sent;
  }
  return sent.value.ok ? await readBlob(sent.value) : await failure(sent.value, v.never());
}
