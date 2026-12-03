/**
 * The homeserver of the direct-invite tests (WFE-421): it answers the join and
 * the `m.direct` read and write of lain from a script and records every call.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';

import { DIRECT_PATH } from './matrixQuery';
import { server } from './server';

/** The room lain is invited to. */
export const INVITED_ROOM = '!i:wired.example';

/** One answer of the homeserver. */
type Reply = { readonly status: number; readonly body: JsonBodyType };

/** What a test makes the homeserver answer; `m.direct` is unset and the rest succeeds. */
type Script = { readonly read?: Reply; readonly save?: Reply };

/** One request the homeserver received. */
type Sent = { readonly method: string; readonly path: string; readonly body: unknown };

/** The answer for an account that has never set `m.direct`. */
const UNSET: Reply = { status: 404, body: { errcode: 'M_NOT_FOUND', error: 'None' } };

/** Serves the calls from {@link script} and returns the list they are recorded in. */
export function serveDirectInvite(script: Script = {}): Sent[] {
  const sent: Sent[] = [];
  const reply = ({ status, body }: Reply): Response => HttpResponse.json(body, { status });
  server.use(
    http.all('https://wired.example/_matrix/client/*', async ({ request }) => {
      const text = await request.text();
      const path = new URL(request.url).pathname.replace('/_matrix/client', '');
      sent.push({ method: request.method, path, body: text === '' ? null : JSON.parse(text) });
      if (path !== DIRECT_PATH) {
        return HttpResponse.json({ room_id: INVITED_ROOM });
      }
      return request.method === 'GET'
        ? reply(script.read ?? UNSET)
        : reply(script.save ?? { status: 200, body: {} });
    }),
  );
  return sent;
}
