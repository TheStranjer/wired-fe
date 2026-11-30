/**
 * Reads the media of an `m.image`, `m.video`, `m.audio` or `m.file` message
 * (`instant_messaging`): the `mxc://` address and the `info` the views show.
 * The file is a plain `url`, or in an encrypted room a `file` object (WFE-395:
 * address, key, IV and hash), and so is a thumbnail (`thumbnail_url`,
 * `thumbnail_file`). A message with neither (a missing or malformed address, a
 * `file` that is not `v2`) has no media, so it stays an unsupported line.
 */
import { variantOf } from './content';
import type { MatrixLineVariant, MatrixMedia, MatrixMediaKind } from './types';
import { readEncryptedFile } from '../../crypto/attachmentFile';
import { isRecord } from '../../lib/guards';
import { parseMxc } from '../../lib/mxc';

/** The media kind of a `msgtype`, or null for a msgtype that carries none. */
function kindOf(msgtype: unknown): MatrixMediaKind | null {
  switch (msgtype) {
    case 'm.image':
      return 'image';
    case 'm.video':
      return 'video';
    case 'm.audio':
      return 'audio';
    case 'm.file':
      return 'file';
    default:
      return null;
  }
}

/** A value as an `mxc://` URI when it is a valid one, else null. */
function mxcOf(value: unknown): string | null {
  return typeof value === 'string' && parseMxc(value) !== null ? value : null;
}

/** A value as a string, else null. */
function stringOf(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** A value as a non-negative finite number, else null. */
function sizeOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** The name to show: `filename` when the message has one, else the `body`. */
function nameOf(content: Readonly<Record<string, unknown>>): string {
  return stringOf(content['filename']) ?? stringOf(content['body']) ?? '';
}

/** Where the file of `content` is: its address, and the key that opens it when it is encrypted. Null with no usable address. */
function locationOf(
  content: Readonly<Record<string, unknown>>,
): Pick<MatrixMedia, 'url' | 'file'> | null {
  const file = readEncryptedFile(content['file']);
  if (file !== null) {
    return { url: file.url, file };
  }
  const url = mxcOf(content['url']);
  return url === null ? null : { url };
}

/** Where the thumbnail of a file is, encrypted or not; its address is null when it has none. */
function thumbnailOf(
  info: Readonly<Record<string, unknown>>,
): Pick<MatrixMedia, 'thumbnailUrl' | 'thumbnailFile' | 'thumbnailMimetype'> {
  const file = readEncryptedFile(info['thumbnail_file']);
  if (file === null) {
    return { thumbnailUrl: mxcOf(info['thumbnail_url']) };
  }
  const detail = info['thumbnail_info'];
  const mimetype = isRecord(detail) ? stringOf(detail['mimetype']) : null;
  return { thumbnailUrl: file.url, thumbnailFile: file, thumbnailMimetype: mimetype };
}

/** The media `content` carries, or null when it carries none. */
function mediaOf(content: Readonly<Record<string, unknown>>): MatrixMedia | null {
  const kind = kindOf(content['msgtype']);
  const location = locationOf(content);
  if (kind === null || location === null) {
    return null;
  }
  const rawInfo = content['info'];
  const info: Readonly<Record<string, unknown>> = isRecord(rawInfo) ? rawInfo : {};
  return {
    kind,
    ...location,
    name: nameOf(content),
    mimetype: stringOf(info['mimetype']),
    size: sizeOf(info['size']),
    width: sizeOf(info['w']),
    height: sizeOf(info['h']),
    ...thumbnailOf(info),
  };
}

/** What a message is: its line variant and the media it carries, null for a message with none. */
type Shape = {
  readonly variant: MatrixLineVariant;
  readonly media: MatrixMedia | null;
};

/** The shape of `content`: a media message with a usable address is its kind, anything else goes by its `msgtype`. */
export function shapeOf(content: Readonly<Record<string, unknown>>): Shape {
  const media = mediaOf(content);
  return media === null
    ? { variant: variantOf(content['msgtype']), media }
    : { variant: media.kind, media };
}
