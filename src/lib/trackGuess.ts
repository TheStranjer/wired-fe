/**
 * What a track lookup found for a pasted music link (decision 10): the shape
 * every music service's answer is mapped to before it fills the scrobble form.
 */

/** One service's best reading of a linked track. */
export type TrackGuess = {
  title: string;
  artist: string | null;
  album: string | null;
  lengthMs: number | null;
  externalLink: string;
  /**
   * The artist came from a channel name or a split title, not real music
   * data, so the form asks the user to check it.
   */
  artistGuessed: boolean;
  /** Short service name for logs and tests: `youtube`, `soundcloud`, `spotify`, `itunes`, `musicbrainz`. */
  source: string;
};
