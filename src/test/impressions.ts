/**
 * What the Connected impression tests share (decision 28): a server collecting
 * the reports, the session of an account with a consent, and the wire form of
 * one item. Test wiring only; no assertion lives here.
 */
import { HttpResponse, http } from 'msw';

import { BOB, LAIN } from './bookmarkDesk';
import { server } from './server';
import type { ConnectedConsent } from '../api/schemas/connectedPreferences';
import type { AppAction } from '../state/reducer';

const CONNECTED = `${LAIN.origin}/api/v1/wired/timelines/connected`;

/** Answers each report with the next of `answers`, then 200; collects the bodies. */
export function serveImpressions(answers: readonly Response[] = []): unknown[] {
  const bodies: unknown[] = [];
  const queue = [...answers];
  server.use(
    http.post(`${CONNECTED}/impressions`, async ({ request }) => {
      bodies.push(await request.json());
      return queue.shift() ?? HttpResponse.json({ accepted: 1 });
    }),
    http.get(`${CONNECTED}/preferences`, () => HttpResponse.json({ consent: 'learning' })),
  );
  return bodies;
}

/** Lain and bob signed in, lain active and standing at `consent`. */
export function consenting(consent: ConnectedConsent): readonly AppAction[] {
  return [
    { type: 'accounts', accounts: [LAIN, BOB], activeKey: LAIN.key },
    { type: 'connectedConsent', accountKey: LAIN.key, consent },
  ];
}

/** The body reporting post `id` seen for `dwell` milliseconds, with `opened` flags set. */
export function reportOf(id: string, dwell: number, opened: Record<string, boolean> = {}): unknown {
  return {
    impressions: [
      {
        status_id: id,
        dwell_ms: dwell,
        opened_thread: false,
        opened_media: false,
        opened_profile: false,
        opened_link: false,
        ...opened,
      },
    ],
  };
}
