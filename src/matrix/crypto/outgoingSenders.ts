/**
 * Which endpoint carries which request of the Olm machine (WFE-369): the
 * machine's `RequestType` picks one raw-body wrapper of src/api/matrix, and the
 * request's JSON text goes out unchanged. The numbers are the values of the
 * library's `RequestType` enum, which is not imported as a value so the wasm
 * stays out of the main bundle.
 */
import type { ApiError } from '../../api/errors';
import { uploadSignatures } from '../../api/matrix/crossSigning';
import { putBackedUpKeys } from '../../api/matrix/keyBackup';
import { claimKeys, queryKeys, uploadKeys } from '../../api/matrix/keys';
import type { RawResponse } from '../../api/matrix/raw';
import type { MatrixSession } from '../../api/matrix/request';
import { sendEventRaw } from '../../api/matrix/send';
import { sendToDevice } from '../../api/matrix/toDevice';
import type {
  KeysBackupRequest,
  OutgoingRequest,
  RoomMessageRequest,
  ToDeviceRequest,
} from '../../crypto/machine';
import type { Result } from '../../lib/result';

/** What sending one request comes to. */
export type Sent = Result<RawResponse, ApiError>;

/** Sends one request of one kind. */
type Sender = (session: MatrixSession, request: OutgoingRequest) => Promise<Sent>;

/** `RequestType.KeysUpload`. */
const KEYS_UPLOAD = 0;
/** `RequestType.KeysQuery`. */
const KEYS_QUERY = 1;
/** `RequestType.KeysClaim`. */
const KEYS_CLAIM = 2;
/** `RequestType.ToDevice`. */
const TO_DEVICE = 3;
/** `RequestType.SignatureUpload`. */
const SIGNATURE_UPLOAD = 4;
/** `RequestType.RoomMessage`. */
const ROOM_MESSAGE = 5;
/** `RequestType.KeysBackup`. */
const KEYS_BACKUP = 6;

/** The sender of every request type, by the type's number. */
const SENDERS: Readonly<Record<number, Sender>> = {
  [KEYS_UPLOAD]: async (session, request) => await uploadKeys(session, request.body),
  [KEYS_QUERY]: async (session, request) => await queryKeys(session, request.body),
  [KEYS_CLAIM]: async (session, request) => await claimKeys(session, request.body),
  [TO_DEVICE]: async (session, request) => {
    const call = request as ToDeviceRequest;
    return await sendToDevice(session, {
      eventType: call.event_type,
      txnId: call.txn_id,
      body: call.body,
    });
  },
  [SIGNATURE_UPLOAD]: async (session, request) => await uploadSignatures(session, request.body),
  [ROOM_MESSAGE]: async (session, request) => {
    const call = request as RoomMessageRequest;
    return await sendEventRaw(session, {
      roomId: call.room_id,
      type: call.event_type,
      txnId: call.txn_id,
      body: call.body,
    });
  },
  [KEYS_BACKUP]: async (session, request) => {
    const call = request as KeysBackupRequest;
    return await putBackedUpKeys(session, { version: call.version, body: call.body });
  },
};

/**
 * Sends {@link request} to the endpoint of its type; null when the type is one
 * this client does not know.
 */
export async function sendRequest(
  session: MatrixSession,
  request: OutgoingRequest,
): Promise<Sent | null> {
  const sender = SENDERS[request.type];
  return sender === undefined ? null : await sender(session, request);
}
