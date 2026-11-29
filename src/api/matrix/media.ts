/**
 * Matrix media. Authenticated download (`authed-content-repo.yaml`):
 * `GET /_matrix/client/v1/media/download/{server}/{mediaId}` and
 * `GET /_matrix/client/v1/media/thumbnail/{server}/{mediaId}`. The bytes need
 * the account's bearer token, which an `<img src>` cannot send, so
 * {@link fetchMedia} returns them as a `Blob` for the caller to show through an
 * object URL. The `mxc://` URI is validated first (`src/lib/mxc`). Upload
 * (`content-repo.yaml`, WFE-388): {@link uploadMedia} posts raw bytes to
 * `/_matrix/media/v3/upload` and returns the `mxc://` address, after
 * {@link fetchUploadLimit} (`m.upload.size`) has said whether the file fits.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixCaller, type MatrixSession, failure, matrixRequest, send } from './request';
import { activeLocale } from '../../i18n/activeLocale';
import { formatBytes } from '../../i18n/formatBytes';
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

/** The `m.upload.size` of `GET /_matrix/client/v1/media/config`: the largest upload in bytes, when the server says. */
const MediaConfigSchema = v.pipe(
  v.object({ 'm.upload.size': v.optional(v.number()) }),
  v.transform((config) => config['m.upload.size'] ?? null),
);

/**
 * The largest file the homeserver takes, in bytes. Null when it does not say
 * or the question fails: the server then decides at the upload.
 */
export async function fetchUploadLimit(session: MatrixCaller): Promise<number | null> {
  const config = await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v1', 'media', 'config'),
    schema: MediaConfigSchema,
  });
  return config.ok ? config.value : null;
}

/** The `{ content_uri }` of an upload, mapped onto the address itself. */
const ContentUriSchema = v.pipe(
  v.object({ content_uri: v.string() }),
  v.transform((body) => body.content_uri),
);

/** The refusal of a file over the limit, worded as the homeserver's own `M_TOO_LARGE` would be. */
function tooLarge(size: number, limit: number): ApiError {
  const locale = activeLocale();
  const message = t('api.upload_too_large', {
    size: formatBytes(locale, size),
    limit: formatBytes(locale, limit),
  });
  return { kind: 'matrix', status: 413, error: { errcode: 'M_TOO_LARGE', message, type: 'other' } };
}

/** A file to upload and the name it goes up under. */
export type Upload = { readonly file: Blob; readonly filename: string };

/**
 * Uploads {@link upload} to the homeserver's content repository
 * (`POST /_matrix/media/v3/upload`, the raw bytes under the file's own content
 * type) and returns its `mxc://` address. A file over {@link limit}
 * (`m.upload.size`, null for none) is refused before anything is sent. Never
 * throws.
 */
export async function uploadWithin(
  session: MatrixCaller,
  upload: Upload,
  limit: number | null,
): Promise<Result<string, ApiError>> {
  const { file, filename } = upload;
  if (limit !== null && file.size > limit) {
    return err(tooLarge(file.size, limit));
  }
  return await matrixRequest(session, {
    method: 'POST',
    path: joinPath('v3', 'upload'),
    media: true,
    query: { filename },
    bytes: file,
    schema: ContentUriSchema,
  });
}

/**
 * Uploads {@link file} as {@link filename} and returns its `mxc://` address,
 * after asking the server for its upload limit ({@link fetchUploadLimit}); a
 * file over it is refused before anything is sent. A caller with many files
 * asks once and uses {@link uploadWithin}. Never throws.
 */
export async function uploadMedia(
  session: MatrixCaller,
  file: Blob,
  filename: string,
): Promise<Result<string, ApiError>> {
  return await uploadWithin(session, { file, filename }, await fetchUploadLimit(session));
}
