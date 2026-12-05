/**
 * The preview card a server attaches to a post that links somewhere (decision
 * 7): the page's title, description, site name and picture, as Wired, Mastodon
 * and Pleroma/Akkoma send it. Only `url` is required, and a card whose `url`
 * is not http(s) is no card at all. A card's `html` and `embed_url` are never
 * kept: WiredFE renders no third-party embeds.
 */

import * as v from 'valibot';

import { isHttpUrl } from '../../lib/url';

/** What the linked page is, as the server classified it. */
type PreviewCardType = 'link' | 'photo' | 'video' | 'rich';

/** The page a post links to; every string is plain text from a remote server. */
export type PreviewCard = {
  readonly url: string;
  readonly title: string;
  readonly description: string;
  readonly providerName: string;
  readonly image: string | null;
  readonly type: PreviewCardType;
};

/** A text field: absent, null or not a string all read as the empty string. */
const TextSchema = v.fallback(v.optional(v.string(), ''), '');

/** The wire fields WiredFE reads; the object schema drops every other one. */
const PreviewCardWireSchema = v.object({
  url: v.pipe(v.string(), v.check(isHttpUrl)),
  title: TextSchema,
  description: TextSchema,
  provider_name: TextSchema,
  image: TextSchema,
  type: v.fallback(v.picklist(['link', 'photo', 'video', 'rich']), 'link'),
});

/**
 * The card in `raw`, or null when it holds none. A card without a title is
 * titled by its address, one without a provider is named by its host.
 */
function parsePreviewCard(raw: unknown): PreviewCard | null {
  const result = v.safeParse(PreviewCardWireSchema, raw);
  if (!result.success) {
    return null;
  }
  const { url, title, description, provider_name: provider, image, type } = result.output;
  return {
    url,
    title: title.trim() === '' ? url : title,
    description,
    providerName: provider.trim() === '' ? new URL(url).host : provider,
    image: isHttpUrl(image) ? image : null,
    type,
  };
}

/** Parses a status's `card`: null, junk and a non-http link all mean "no card". */
export const PreviewCardSchema: v.GenericSchema<unknown, PreviewCard | null> = v.pipe(
  v.unknown(),
  v.transform(parsePreviewCard),
);
