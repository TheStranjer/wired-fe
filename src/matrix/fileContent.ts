/**
 * The `m.room.message` content of a file sent into a Matrix room (WFE-388,
 * `instant_messaging`): the file goes up to the content repository, then its
 * `mxc://` address, `info` and `msgtype` make the event. An image is `m.image`
 * with its pixel size and, when it is over 800 px, a thumbnail the client
 * makes and uploads too; video is `m.video`, audio `m.audio`, anything else
 * `m.file`. `body` is the file name, except for an image the reader described:
 * the alt text is its `body`, and `filename` keeps the name.
 */
import { imageThumbnail } from './imageInfo';
import { placeFile, placedFields } from './placeFile';
import type { MatrixSession } from './session';
import { describeApiError } from '../api/errors';
import { type Result, err, ok } from '../lib/result';

/**
 * A file on its way into a room: the file, the alt text typed for it (empty
 * means none), the server's upload limit and whether the room is encrypted,
 * which makes the file go up encrypted and the content carry `file` (WFE-395).
 */
export type FileUpload = {
  readonly file: File;
  readonly description: string;
  /** `m.upload.size`; null when the server names none. */
  readonly limit: number | null;
  readonly encrypted: boolean;
};

/** The `content` of a message event. */
export type Content = Readonly<Record<string, unknown>>;

/** The `msgtype` of a file of the given content type. */
function msgtypeOf(mimetype: string): 'm.image' | 'm.video' | 'm.audio' | 'm.file' {
  if (mimetype.startsWith('image/')) {
    return 'm.image';
  }
  if (mimetype.startsWith('video/')) {
    return 'm.video';
  }
  return mimetype.startsWith('audio/') ? 'm.audio' : 'm.file';
}

/** The `info` every file has: its content type, when it has one, and its size. */
function baseInfo(file: File): Record<string, unknown> {
  return { ...(file.type === '' ? {} : { mimetype: file.type }), size: file.size };
}

/**
 * Builds the `content` of the message that sends {@link upload}: uploads the
 * file (and the thumbnail of a big image), encrypted first in an encrypted
 * room, or the reason one upload failed.
 */
export async function buildFileContent(
  session: MatrixSession,
  upload: FileUpload,
): Promise<Result<Content, string>> {
  const { file, description, limit, encrypted } = upload;
  const how = { limit, encrypted };
  const sent = await placeFile(session, { file, filename: file.name }, how);
  if (!sent.ok) {
    return err(describeApiError(sent.error));
  }
  const msgtype = msgtypeOf(file.type);
  const image = msgtype === 'm.image';
  const body = image && description !== '' ? description : file.name;
  const extra = image ? await imageThumbnail(session, file, how) : {};
  return ok({
    msgtype,
    body,
    ...(body === file.name ? {} : { filename: file.name }),
    ...placedFields(sent.value, false),
    info: { ...baseInfo(file), ...extra },
  });
}
