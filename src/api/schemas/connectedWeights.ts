/**
 * A user's Connected weights (decision 28), as Wired answers
 * `/api/v1/wired/timelines/connected/weights`: how much each signal counts in
 * the ranking. A server without text or image similarity omits `content` or
 * `visual`; those read as null.
 */
import * as v from 'valibot';

/** Every weight the server ranks by, in the order they are shown. */
export const WEIGHT_NAMES = [
  'affinity',
  'social_proof',
  'velocity',
  'tag_affinity',
  'replies',
  'exploration',
  'out_of_network',
  'content',
  'visual',
] as const;

/** The name of one weight, as the server spells it. */
export type WeightName = (typeof WEIGHT_NAMES)[number];

/** A user's weights; null where the server did not send that key. */
export type ConnectedWeights = Readonly<Record<WeightName, number | null>>;

/** A weight a server may leave out. */
const OptionalWeight = v.optional(v.nullable(v.number()), null);

/** The weights object; the keys keep the server's names. */
export const ConnectedWeightsSchema = v.object({
  affinity: v.number(),
  social_proof: v.number(),
  velocity: v.number(),
  tag_affinity: v.number(),
  replies: v.number(),
  exploration: v.number(),
  out_of_network: v.number(),
  content: OptionalWeight,
  visual: OptionalWeight,
});
