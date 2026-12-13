/**
 * Why Wired's Connected timeline picked a post (decision 28): the reasons of a
 * status's `wired.connected` block. Each reason is parsed on its own, so a kind
 * this client doesn't know, or a malformed one, is dropped without failing the
 * post.
 */

import * as v from 'valibot';

/** One reason a post is in the Connected timeline; strongest kinds first. */
export type ConnectedReason =
  | { readonly kind: 'followed' }
  | { readonly kind: 'affinity' }
  | { readonly kind: 'social_proof'; readonly count: number }
  | { readonly kind: 'tag'; readonly tag: string }
  | { readonly kind: 'trending'; readonly domain: string | null }
  | { readonly kind: 'exploration' }
  | { readonly kind: 'new_author' }
  | { readonly kind: 'similar' };

/** One reason as Wired sends it, tagged by `kind`. */
const ConnectedReasonSchema: v.GenericSchema<unknown, ConnectedReason> = v.variant('kind', [
  v.object({ kind: v.literal('followed') }),
  v.object({ kind: v.literal('affinity') }),
  v.object({ kind: v.literal('social_proof'), count: v.pipe(v.number(), v.integer()) }),
  v.object({ kind: v.literal('tag'), tag: v.string() }),
  v.object({ kind: v.literal('trending'), domain: v.nullable(v.string()) }),
  v.object({ kind: v.literal('exploration') }),
  v.object({ kind: v.literal('new_author') }),
  v.object({ kind: v.literal('similar') }),
]);

/** The part of a status's `wired` block that holds the reasons, still unparsed. */
const WiredBlockSchema = v.object({
  connected: v.object({ reasons: v.array(v.unknown()) }),
});

/**
 * The reasons in a status's `wired` block, in order, without the ones that
 * don't parse; null when the block holds no `connected.reasons` array.
 */
export function connectedReasonsOf(wired: unknown): readonly ConnectedReason[] | null {
  const block = v.safeParse(WiredBlockSchema, wired);
  if (!block.success) {
    return null;
  }
  return block.output.connected.reasons.flatMap((item) => {
    const result = v.safeParse(ConnectedReasonSchema, item);
    return result.success ? [result.output] : [];
  });
}

/** The `connected_reasons` entry of a Status; empty when there are none to keep. */
export function reasonsPart(wired: unknown): {
  readonly connected_reasons?: readonly ConnectedReason[];
} {
  const reasons = connectedReasonsOf(wired);
  return reasons !== null && reasons.length > 0 ? { connected_reasons: reasons } : {};
}
