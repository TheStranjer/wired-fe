/**
 * The rules of the Connected weights (decision 28): the range each takes, its
 * default, and how `/weights <name> <value>` is read before anything is sent.
 */

import { WEIGHT_NAMES, type WeightName } from '../api/schemas/connectedWeights';
import { type Result, err, ok } from '../lib/result';

/** The least and most each weight takes, both included. */
export const WEIGHT_RANGES: Readonly<Record<WeightName, readonly [min: number, max: number]>> = {
  affinity: [0, 3],
  social_proof: [0, 3],
  velocity: [0, 3],
  tag_affinity: [0, 3],
  replies: [0, 3],
  exploration: [0, 0.5],
  out_of_network: [0, 1],
  content: [0, 3],
  visual: [0, 3],
};

/** What each weight is until its user changes it. */
export const DEFAULT_WEIGHTS: Readonly<Record<WeightName, number>> = {
  affinity: 1,
  social_proof: 1,
  velocity: 1,
  tag_affinity: 1,
  replies: 1,
  exploration: 0.2,
  out_of_network: 0.7,
  content: 1,
  visual: 1,
};

/** Why a typed weight cannot be sent. */
export type WeightProblem = 'unknownName' | 'notANumber' | 'outOfRange';

/** The refusals by name: tags for the caller to word, never shown as they are. */
const REFUSED = {
  unknownName: 'unknownName',
  notANumber: 'notANumber',
  outOfRange: 'outOfRange',
} as const satisfies Record<WeightProblem, WeightProblem>;

/** A plain non-negative decimal: no sign, no exponent. */
const DECIMAL = /^\d+(\.\d+)?$/u;

/** The weight {@link name} set to {@link value}, as typed, or why it cannot be. */
export function parseWeight(
  name: string,
  value: string,
): Result<{ name: WeightName; value: number }, WeightProblem> {
  const known = WEIGHT_NAMES.find((one) => one === name);
  if (known === undefined) {
    return err(REFUSED.unknownName);
  }
  if (!DECIMAL.test(value)) {
    return err(REFUSED.notANumber);
  }
  const number = Number(value);
  const [min, max] = WEIGHT_RANGES[known];
  return number >= min && number <= max
    ? ok({ name: known, value: number })
    : err(REFUSED.outOfRange);
}
