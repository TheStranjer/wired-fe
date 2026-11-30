/**
 * The shield of a decrypted event (WFE-401): the library's `ShieldState` for
 * the sender's device, as {@link EventTrust}. The library decides the colour:
 * `none` for a verified device (or our own verified one), `grey` when the
 * authenticity is not guaranteed (a key from backup) or the device is
 * unverified while its owner is not, `red` when the owner is verified but this
 * device is not signed by them, or the device is unknown or deleted. This
 * module only names the colour and the reason, so the view can say it in
 * words (decision 19); the library's own message is English and is not shown.
 */
import type { CryptoModule } from '../../crypto/load';
import type { EventTrust, ShieldReason } from '../../state/matrixTimelineTypes';

/** The library's shield state. */
type LibraryShield = CryptoModule['ShieldState']['prototype'];

/** The reason {@link code} gives for a shield that is not clear. */
function reasonOf(crypto: CryptoModule, code: LibraryShield['code']): ShieldReason {
  if (code === undefined) {
    return 'other';
  }
  switch (code) {
    case crypto.ShieldStateCode.AuthenticityNotGuaranteed:
      return 'authenticity_not_guaranteed';
    case crypto.ShieldStateCode.UnknownDevice:
      return 'unknown_device';
    case crypto.ShieldStateCode.UnsignedDevice:
      return 'unsigned_device';
    case crypto.ShieldStateCode.UnverifiedIdentity:
      return 'unverified_identity';
    case crypto.ShieldStateCode.VerificationViolation:
      return 'verification_violation';
    case crypto.ShieldStateCode.MismatchedSender:
      return 'mismatched_sender';
    default:
      return 'other';
  }
}

/** The trust {@link state} says: its colour, and for a grey or red one the reason. */
export function trustOf(crypto: CryptoModule, state: LibraryShield): EventTrust {
  switch (state.color) {
    case crypto.ShieldColor.Red:
      return { shield: 'red', reason: reasonOf(crypto, state.code) };
    case crypto.ShieldColor.Grey:
      return { shield: 'grey', reason: reasonOf(crypto, state.code) };
    case crypto.ShieldColor.None:
      return { shield: 'none', reason: null };
  }
}
