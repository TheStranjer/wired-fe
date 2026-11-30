/**
 * Sending files into a Matrix room (WFE-388, docs/MATRIX.md). Each file is one
 * event: it shows at once as a pending local echo saying it is uploading, goes
 * up to the content repository (./fileContent), and then the event is sent
 * through the same path as a text message (./send): the echo shows the final
 * content, `PUT .../send` follows, and `/sync` confirms it. The files go one
 * after another, so they arrive in order. A failure of the upload or of the
 * send marks the echo failed; {@link retrySend} tries again under the same
 * transaction id, uploading again only when the upload itself failed. In an
 * encrypted room (WFE-395) each file, and its thumbnail, is encrypted before
 * the upload, and the event carries `file` and goes out encrypted.
 */
import { type Content, type FileUpload, buildFileContent } from './fileContent';
import { checked, failedEntry, retryText } from './send';
import {
  type Delivery,
  type SendContext,
  type Target,
  deliver,
  echo,
  markFailed,
} from './sendDelivery';
import { fetchUploadLimit } from '../api/matrix/media';
import { newTxnId } from '../api/matrix/txnId';
import { t } from '../i18n/translate';
import type { AttachedFile } from '../state/draft';
import { isEncrypted } from '../state/matrixRoomInfo';

/** A file that has not been sent yet, and the event content once it is uploaded. */
type Held = {
  readonly upload: FileUpload;
  readonly content: Content | null;
};

/** The files whose event has not been taken by the homeserver, by transaction id: what a retry sends again. */
const HELD = new Map<string, Held>();

/** The content of the echo that shows {@link file} is going up. */
function uploadingContent(file: File): Content {
  return { msgtype: 'm.text', body: t('matrix.send_uploading', { file: file.name }) };
}

/** Uploads what is not up yet, shows the event's content and sends it; the reason it failed, or null. */
async function run(context: SendContext, delivery: Delivery, held: Held): Promise<string | null> {
  const { txnId } = delivery;
  let { content } = held;
  if (content === null) {
    const built = await buildFileContent(delivery.session, held.upload);
    if (!built.ok) {
      return markFailed(context, delivery, built.error);
    }
    content = built.value;
    HELD.set(txnId, { ...held, content });
  }
  const ready = { ...delivery, content };
  echo(context, ready);
  const reason = await deliver(context, ready);
  if (reason === null) {
    HELD.delete(txnId);
  }
  return reason;
}

/**
 * Sends {@link request}'s files into its room, one event each: every file
 * shows an echo at once, then they go up and out in order. Resolves to the
 * reason nothing was started (an unknown room, no session), else null; a
 * file that fails shows on its own echo, which {@link retrySend} sends again.
 */
export async function sendFiles(
  context: SendContext,
  request: Target & { readonly files: readonly AttachedFile[] },
): Promise<string | null> {
  const found = checked(context, request);
  if (!found.ok) {
    return found.error;
  }
  const limit = await fetchUploadLimit(found.value.session);
  const encrypted = isEncrypted(found.value.room.state);
  const entries = request.files.map(({ file, description }) => {
    const delivery = {
      accountKey: request.accountKey,
      roomId: request.roomId,
      session: found.value.session,
      txnId: newTxnId(),
      content: uploadingContent(file),
      encrypted,
    };
    const held = { upload: { file, description, limit, encrypted }, content: null };
    HELD.set(delivery.txnId, held);
    echo(context, delivery);
    return { delivery, held };
  });
  for (const { delivery, held } of entries) {
    await run(context, delivery, held);
  }
  return null;
}

/** Sends the held file of {@link target}'s transaction again, with the upload limit and the room's encryption as they are now. */
async function resend(
  context: SendContext,
  target: Omit<Delivery, 'content'>,
  held: Held,
): Promise<string | null> {
  const limit = await fetchUploadLimit(target.session);
  const encrypted = target.encrypted === true;
  const again = { ...held, upload: { ...held.upload, limit, encrypted } };
  HELD.set(target.txnId, again);
  const content = held.content ?? uploadingContent(held.upload.file);
  const delivery = { ...target, content };
  echo(context, delivery);
  return await run(context, delivery, again);
}

/**
 * Sends the failed message of transaction {@link target}.txnId again under the
 * same transaction id: a file goes up again only if its upload failed, any
 * other message is sent as {@link retryText} does.
 */
export async function retrySend(
  context: SendContext,
  target: Target & { readonly txnId: string },
): Promise<string | null> {
  const held = HELD.get(target.txnId);
  if (held === undefined) {
    return await retryText(context, target);
  }
  const found = checked(context, target);
  if (!found.ok) {
    return found.error;
  }
  if (failedEntry(found.value.room, target.txnId) === null) {
    return t('matrix.send_retry_unknown');
  }
  const { session, room } = found.value;
  return await resend(context, { ...target, session, encrypted: isEncrypted(room.state) }, held);
}
