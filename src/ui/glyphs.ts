/**
 * The path data of every pixel glyph shared with Wired Droid (decision 20),
 * by meaning, read from the SVG sources in ./glyphs.
 */
import { glyphPath } from './glyphPath';
import account from './glyphs/account.svg?raw';
import back from './glyphs/back.svg?raw';
import bookmark from './glyphs/bookmark.svg?raw';
import boost from './glyphs/boost.svg?raw';
import close from './glyphs/close.svg?raw';
import compose from './glyphs/compose.svg?raw';
import contentWarning from './glyphs/contentWarning.svg?raw';
import emoji from './glyphs/emoji.svg?raw';
import favourite from './glyphs/favourite.svg?raw';
import home from './glyphs/home.svg?raw';
import hourglass from './glyphs/hourglass.svg?raw';
import markdown from './glyphs/markdown.svg?raw';
import media from './glyphs/media.svg?raw';
import mediaHidden from './glyphs/mediaHidden.svg?raw';
import mediaShown from './glyphs/mediaShown.svg?raw';
import messages from './glyphs/messages.svg?raw';
import more from './glyphs/more.svg?raw';
import notifications from './glyphs/notifications.svg?raw';
import play from './glyphs/play.svg?raw';
import poll from './glyphs/poll.svg?raw';
import quote from './glyphs/quote.svg?raw';
import react from './glyphs/react.svg?raw';
import reply from './glyphs/reply.svg?raw';
import scrobble from './glyphs/scrobble.svg?raw';
import search from './glyphs/search.svg?raw';
import send from './glyphs/send.svg?raw';
import visibilityDirect from './glyphs/visibilityDirect.svg?raw';
import visibilityPrivate from './glyphs/visibilityPrivate.svg?raw';
import visibilityPublic from './glyphs/visibilityPublic.svg?raw';
import visibilityUnlisted from './glyphs/visibilityUnlisted.svg?raw';

/** What a glyph means; each has a file of the same name. */
export type GlyphName =
  | 'account'
  | 'back'
  | 'bookmark'
  | 'boost'
  | 'close'
  | 'compose'
  | 'contentWarning'
  | 'emoji'
  | 'favourite'
  | 'home'
  | 'hourglass'
  | 'markdown'
  | 'media'
  | 'mediaHidden'
  | 'mediaShown'
  | 'messages'
  | 'more'
  | 'notifications'
  | 'play'
  | 'poll'
  | 'quote'
  | 'react'
  | 'reply'
  | 'scrobble'
  | 'search'
  | 'send'
  | 'visibilityDirect'
  | 'visibilityPrivate'
  | 'visibilityPublic'
  | 'visibilityUnlisted';

/** The `d` of each glyph, in a 24-unit view box. */
export const GLYPHS: Readonly<Record<GlyphName, string>> = {
  account: glyphPath(account),
  back: glyphPath(back),
  bookmark: glyphPath(bookmark),
  boost: glyphPath(boost),
  close: glyphPath(close),
  compose: glyphPath(compose),
  contentWarning: glyphPath(contentWarning),
  emoji: glyphPath(emoji),
  favourite: glyphPath(favourite),
  home: glyphPath(home),
  hourglass: glyphPath(hourglass),
  markdown: glyphPath(markdown),
  media: glyphPath(media),
  mediaHidden: glyphPath(mediaHidden),
  mediaShown: glyphPath(mediaShown),
  messages: glyphPath(messages),
  more: glyphPath(more),
  notifications: glyphPath(notifications),
  play: glyphPath(play),
  poll: glyphPath(poll),
  quote: glyphPath(quote),
  react: glyphPath(react),
  reply: glyphPath(reply),
  scrobble: glyphPath(scrobble),
  search: glyphPath(search),
  send: glyphPath(send),
  visibilityDirect: glyphPath(visibilityDirect),
  visibilityPrivate: glyphPath(visibilityPrivate),
  visibilityPublic: glyphPath(visibilityPublic),
  visibilityUnlisted: glyphPath(visibilityUnlisted),
};
