/**
 * Translation between Pleroma's admin config tuples,
 * `{"tuple": [":name", value]}`, and the plain objects of the Connected
 * settings (decision 29). Pure: the answer's envelope is parsed by
 * ./schemas/adminConfig. The peer crawl has no `enabled`, the mode switches
 * it; an older server's `enabled` is not read.
 */
import { isRecord } from '../lib/guards';

/** How much of Connected runs: none, ranking only, or ranking plus the peer crawl. */
export type ConnectedMode = 'off' | 'passive' | 'crawl';

/** A value one subkey can be set to. */
export type SettingValue = boolean | number | string;

/** The `:wired :connected` settings; null where the server did not send the subkey (an older server). */
export type ConnectedAdmin = {
  readonly mode: ConnectedMode | null;
  readonly textEmbeddings: boolean | null;
  readonly imageEmbeddings: boolean | null;
  readonly learnedRanking: boolean | null;
};

/** The `:wired :peer_crawl` budgets; null where absent. */
export type PeerCrawlAdmin = {
  readonly hourlyBudget: number | null;
  readonly frontierCap: number | null;
  readonly trendFetchTopN: number | null;
  readonly refreshHourlyBudget: number | null;
  readonly refreshSampleRatio: number | null;
};

/** Both Connected entries of the admin config. */
export type AdminConnectedConfig = {
  /** Null when the server has no `:connected` key at all. */
  readonly connected: ConnectedAdmin | null;
  readonly peerCrawl: PeerCrawlAdmin | null;
  readonly needReboot: boolean;
};

/** One `{group, key, value}` entry of the answer. */
type ConfigEntry = { readonly group: string; readonly key: string; readonly value: unknown };

/** The wire entry that sets one subkey. */
type TupleEntry = {
  readonly group: string;
  readonly key: string;
  readonly value: readonly { readonly tuple: readonly [string, SettingValue] }[];
};

/** The group both entries live in. */
const GROUP = ':wired';

/** {@link name} without its one leading colon, if it has one. */
function stripColon(name: string): string {
  return name.replace(/^:/u, '');
}

/** The `[name, value]` pair of one keyword list item; empty for anything that is not one. */
function pairOf(item: unknown): readonly (readonly [string, unknown])[] {
  const tuple: unknown = isRecord(item) ? item['tuple'] : null;
  if (!Array.isArray(tuple) || tuple.length !== 2) {
    return [];
  }
  const pair: readonly unknown[] = tuple;
  const [name, value] = pair;
  return typeof name === 'string' ? [[stripColon(name), value]] : [];
}

/** The keyword list {@link value} as a map from subkey (colon stripped) to value; empty for anything that is not one. */
export function keywordMap(value: unknown): ReadonlyMap<string, unknown> {
  const items: readonly unknown[] = Array.isArray(value) ? value : [];
  return new Map(items.flatMap((item) => pairOf(item)));
}

/** The wire entry that sets {@link subkey} of `:wired` {@link key}. */
export function tupleEntry(key: string, subkey: string, value: SettingValue): TupleEntry {
  return { group: GROUP, key, value: [{ tuple: [`:${subkey}`, value] }] };
}

/** A switch; null for any other type. */
function asBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

/** A budget or cap: a whole number; null for anything else. */
function asCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** A ratio; null for anything but a number. */
function asRatio(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

/** A mode, sent with or without a leading colon; null for anything else. */
function asMode(value: unknown): ConnectedMode | null {
  const name = typeof value === 'string' ? stripColon(value) : null;
  return name === 'off' || name === 'passive' || name === 'crawl' ? name : null;
}

/** The `:connected` settings in {@link map}. */
function readConnected(map: ReadonlyMap<string, unknown>): ConnectedAdmin {
  return {
    mode: asMode(map.get('mode')),
    textEmbeddings: asBoolean(map.get('text_embeddings')),
    imageEmbeddings: asBoolean(map.get('image_embeddings')),
    learnedRanking: asBoolean(map.get('learned_ranking')),
  };
}

/** The `:peer_crawl` budgets in {@link map}. */
function readPeerCrawl(map: ReadonlyMap<string, unknown>): PeerCrawlAdmin {
  return {
    hourlyBudget: asCount(map.get('hourly_budget')),
    frontierCap: asCount(map.get('frontier_cap')),
    trendFetchTopN: asCount(map.get('trend_fetch_top_n')),
    refreshHourlyBudget: asCount(map.get('refresh_hourly_budget')),
    refreshSampleRatio: asRatio(map.get('refresh_sample_ratio')),
  };
}

/** The subkeys of `:wired` {@link key}, or null when {@link configs} lacks that entry. */
function entryMap(
  configs: readonly ConfigEntry[],
  key: string,
): ReadonlyMap<string, unknown> | null {
  const entry = configs.find((config) => config.group === GROUP && config.key === key);
  return entry === undefined ? null : keywordMap(entry.value);
}

/** Both Connected entries of an answer's {@link configs}. */
export function fromConfigs(
  configs: readonly ConfigEntry[],
  needReboot: boolean,
): AdminConnectedConfig {
  const connected = entryMap(configs, ':connected');
  const peerCrawl = entryMap(configs, ':peer_crawl');
  return {
    connected: connected === null ? null : readConnected(connected),
    peerCrawl: peerCrawl === null ? null : readPeerCrawl(peerCrawl),
    needReboot,
  };
}
