/**
 * Matrix content URIs: `mxc://<server>/<mediaId>`. {@link parseMxc} accepts only
 * the shapes the spec allows, a server name (a DNS name or an IP literal, with
 * an optional port) and a media id of letters, digits, `-` and `_`, so nothing
 * odd can reach a request path. Pure.
 */

/** A parsed content URI. */
export type Mxc = {
  /** The server name, port included, e.g. `matrix.example:8448`. */
  readonly server: string;
  readonly mediaId: string;
};

/** The whole URI: no query, no fragment, no extra path segment. */
const MXC =
  /^mxc:\/\/(?<server>(?:[A-Za-z0-9.-]{1,255}|\[[0-9A-Fa-f:.]{2,45}\])(?::\d{1,5})?)\/(?<mediaId>[A-Za-z0-9_-]{1,255})$/u;

/** The server and media id of {@link uri}, or null when it is not a valid `mxc://` URI. */
export function parseMxc(uri: string): Mxc | null {
  const groups = MXC.exec(uri)?.groups;
  const server = groups?.['server'];
  const mediaId = groups?.['mediaId'];
  return server === undefined || mediaId === undefined ? null : { server, mediaId };
}
