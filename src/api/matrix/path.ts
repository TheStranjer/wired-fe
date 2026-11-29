/**
 * Path and query building for Matrix endpoints: room ids carry `!` and `:`,
 * aliases `#`, event ids `$`, user ids `@`, so every path segment is
 * percent-encoded.
 */

/**
 * Joins {@link segments} into a path starting with `/`, each one run through
 * `encodeURIComponent`. An empty segment stays empty (a state event with the
 * empty state key ends in `/`).
 */
export function joinPath(...segments: readonly string[]): string {
  return segments.map((segment) => `/${encodeURIComponent(segment)}`).join('');
}

/** A `RoomEventFilter` as the JSON string the `filter` query parameter takes, or `undefined` for none. */
export function filterParam(
  filter: Readonly<Record<string, unknown>> | undefined,
): string | undefined {
  return filter === undefined ? undefined : JSON.stringify(filter);
}
