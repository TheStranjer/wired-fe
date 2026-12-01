/**
 * The `m.relates_to` of an encrypted event in the clear (WFE-411; spec "end to
 * end encryption", `m.relates_to`): a relation (a reply, an edit, a reaction)
 * must also sit in the cleartext content of the `m.room.encrypted` event so
 * servers can aggregate it. The machine may already do this; this makes sure.
 */
import { isRecord } from '../../lib/guards';

/**
 * The JSON text {@link encrypted} (the `m.room.encrypted` content) with the
 * `m.relates_to` of {@link plain} (the plaintext content) added when it has
 * one and the encrypted content does not; unchanged otherwise.
 */
export function withClearRelation(
  encrypted: string,
  plain: Readonly<Record<string, unknown>>,
): string {
  const relation = plain['m.relates_to'];
  const content: unknown = JSON.parse(encrypted);
  if (relation === undefined || !isRecord(content) || 'm.relates_to' in content) {
    return encrypted;
  }
  return JSON.stringify({ ...content, 'm.relates_to': relation });
}
