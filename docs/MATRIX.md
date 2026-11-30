# Matrix

Matrix client support in WiredFE. Later Matrix work cites this file for layout and conventions; it is the reference for decision 20 in `ARCHITECTURE.md`. Everything here is stated as fact. To change it, amend it in the same commit as the code.

## 1. What it is

WiredFE contains a Matrix client, per account. A signed-in account whose instance runs WiredBE with Matrix enabled can join Matrix rooms. A room is a window (decision 13), shown beside feeds, threads and DMs in any pane or float, and every command, hotkey and click that acts on it comes from the one registry (decision 6).

Nothing is bridged between the fediverse and Matrix. A fedi post never appears in a room and a room event never appears in a feed. The two worlds share the window manager, the command line, the account list and the sign-in, and nothing else.

An account without the `matrix` capability (decision 5) sees no Matrix commands, windows or routes. Mastodon and Pleroma/Akkoma accounts never have it.

## 2. Behaviour

### 2.1 Protocol and discovery

WiredFE speaks the spec client-server API to the account's own instance. It never talks to a homeserver the account does not belong to, and it does not use sliding sync or any vendor extension.

The base URL of that API comes from `/.well-known/matrix/client` on the instance origin (`m.homeserver.base_url`). The document is fetched once per session per origin, validated with a valibot schema (decision 7), and cached in memory. A missing or malformed document leaves the account without Matrix, and one info line says why. The `matrix` capability decides whether discovery runs at all.

The `connect-src` of the CSP (decision 3) already allows the instance origin. A well-known base URL on another origin is allowed only when it passes the same origin check as `instances.origins`; otherwise the account has no Matrix.

### 2.2 Sign-in

There is one sign-in. The OAuth flow of decision 8 asks for two more scopes when the backend has the `matrix` capability:

- `urn:matrix:client:api:*`
- `urn:matrix:client:device:<deviceId>`

`<deviceId>` is a fresh random id made at each sign-in (`createDeviceId`, `src/accounts/deviceId.ts`): 10 characters from A–Z and 0–9, drawn with `crypto.getRandomValues`. Both scopes go into the app registration (`POST /api/v1/apps`), the authorize request and the token exchange; `scopesFor` (`src/api/oauthScopes.ts`) builds the string, and only when `caps.matrix` is present. `/connect` detects the capability afresh, and the pending login keeps the base URL and the device id. The cached app is marked when it was registered with the Matrix scopes; a cached app registered without them is registered again when a login asks for Matrix.

After the token arrives, `whoami` (`src/api/matrix/whoami.ts`) is asked at the homeserver base URL. When it answers and names the device id of this sign-in, the account record stores `matrix: { userId, deviceId }`. When it fails or names another device, the account keeps its fedi session, `matrix` stays `null`, and one info line says Matrix is unavailable for that account (`bindMatrix`, `src/accounts/matrixBinding.ts`). A stored account record without the field (one written before Matrix sign-in existed) reads as `matrix: null`.

The Matrix access token is the same token the fedi API uses; there is no second login and no second token store. Tokens are never logged and never put in a URL. A refresh through `refreshAccessToken` refreshes both uses at once.

An account that signed in before the scopes existed has `matrix: null`. `/matrix enable` (`requires: 'matrix'`) runs the login again for the active account with the extra scopes; the account comes back with its Matrix identity.

**The session** (`src/matrix/session.ts`). Each signed-in account with a Matrix identity has a `MatrixSession { accountKey, userId, deviceId, baseUrl, request }`; `request` is `matrixRequest` bound to the account and run inside `withFreshToken`. `matrixSessionFor(deps, accountKey)` returns it, or `null` when the account has no identity, is not signed in, or its instance no longer has the `matrix` capability; `useMatrixSession(accountKey)` is the hook over it. A call answered `M_UNKNOWN_TOKEN` (a 401) trades the refresh token once and retries once; when the trade fails the account is marked expired exactly as a fedi 401 does. The session is derived from the account store and the detected capabilities each time, never cached, so signing out drops it: `matrixSessionFor` answers `null`, and a session object kept past the sign-out answers every call with the not-logged-in error.

### 2.3 End-to-end encryption

Encryption uses `@matrix-org/matrix-sdk-crypto-wasm`. Nothing else in the app imports it, and only `src/crypto` may.

- The wasm module loads as a lazy chunk named `wired.crypto.*` (decision 2). It is a dynamic `import()` made the first time an account's session needs it; a build, a page or an account that never opens an encrypted room never fetches it.
- Each account has its own Olm machine and its own IndexedDB store of crypto state (Olm account, sessions, Megolm keys). `src/crypto` owns that store: no other module opens it (`openMachine`, `closeMachine` and `deleteStore` in `src/crypto/machine.ts`), and it is the second place besides `src/storage` that touches browser persistence. The store is named `wired-crypto-<hash of the account key>`, and the account key carries the instance origin and the account id, so two accounts never share one.
- The Web Locks API keeps one tab in charge of a store. `src/matrix/crypto/machineOwner.ts` starts the machine of every signed-in Matrix account (`useMatrixMachines`, `src/app`) and, before opening it, takes the lock `wired-crypto-<account key>` with `ifAvailable`, then holds it for the session. A tab that cannot take it opens nothing: the account's state is `lockedElsewhere`, its machine is `null` (`machineFor`), and one status line says "Encryption is active in another tab". A tab that opens its machine says so in one status line. The tab does not wait for the lock; it asks again at the next start of the account's machine.
- Signing an account out closes its machine and releases its lock. Deleting its store is the separate, explicit `forgetCryptoStore(accountKey)`, which deletes only while this tab holds the lock.
- `/account logout` (WFE-394) on an account with Matrix first checks whether leaving would lose encrypted history (`src/matrix/signOut.ts`): there is no secret storage (`m.secret_storage.default_key` account data), or no active key backup (`isBackupEnabled()` of the open machine); a state that cannot be found out counts as missing. Then it prints the warning and its choices and signs nobody out; doing nothing cancels, setting up recovery comes first, and `/account logout <account> anyway` signs out regardless. A sign-out that goes ahead logs the device out on the server (`POST /v3/logout`, errors ignored), closes the machine, releases its lock and deletes the store (`forgetCryptoStore`), then runs the usual sign-out. A token expiry that forces the account out never deletes the store: the user may sign back in and the device keys stay valid.
- Encrypted events that cannot be decrypted are shown as a line saying so, never as blank or dropped. A key that arrives later replaces that line.
- Trust shields (WFE-401, `src/matrix/crypto/shield.ts`, `src/views/ShieldMark.tsx`): a decrypted event keeps `trust: { shield: none | grey | red, reason }` from the library's `shieldState()` (lax mode): the library picks the colour (`none` for a verified device or our own verified one, `grey` for authenticity not guaranteed or an unverified device of an unverified user, `red` for a verified user whose device is unsigned, or an unknown or deleted device), and its `ShieldStateCode` becomes the reason, which the view says in our own translated words, never the library's English message. A grey or red shield is a glyph before the nick, two shapes (`⛉` grey, `⛊` red) so colour is never the only cue, with the reason as tooltip and `aria-label`. A message in the clear in an encrypted room (`roomItems`, not decrypted, not an unsent echo or deleted) gets its own open-lock mark, "not encrypted". `/set matrixShields off` hides grey shields; red and the open lock always show. The room header's topic line keeps the lock and "encrypted"; the warning "A member's identity changed" (`IdentityWarning`) comes from the machine's identity of each joined member (`identityNeedsUserApproval` or `hasVerificationViolation`, `src/matrix/crypto/identityChange.ts`), read again when the members or the newest event change, not on a device-list change alone.
- Key backup (WFE-397, `src/matrix/crypto/backup*.ts`): once recovery is set up, `ensureBackup` creates the server backup (key in 4S as `m.megolm_backup.v1`, `auth_data` signed by device and master key) or enables the existing one when 4S holds its key (`missingKey` otherwise). While `enabled`, `backupRoomKeys()` then `processOutgoing` runs after each sync that brought room keys and every 10 minutes.
- Device verification and key backup are commands and windows like any other; neither needs a mouse.

### 2.4 Routes

Matrix routes are hash routes (decision 4), parsed by `src/lib/route.ts` and opened by `src/app/useHashRoute.ts` like the fedi ones:

- `#/#alias:server` opens a room by its alias.
- `#/!room:server` (or `#/!room`, a room version 12 id) opens a room by its id.
- `#/!room:server/$event` opens a room at one event.
- `#/@user:server` opens a Matrix user's profile.

A route carries its server in the identifier, so the qualified `#/<host>/...` form of decision 4 does not apply to them. They open for the active account when it has the `matrix` capability, else for the first signed-in account that has it in store order. With none, one info line names what is missing and the hash stays in the address bar until such an account signs in.

The fedi route `#/@user@host` is unchanged: a user id with a colon and no second `@` is Matrix, one with a second `@` is fedi. Hashtags stay `#/tag/x`. `parseRoute` and `formatRoute` stay exact inverses for the new forms.

`matrix.to` links (`https://matrix.to/#/...`) open inside WiredFE, wherever they appear: a message body, a profile, the command line, a route typed into the address bar. The link is turned into the equivalent hash route; the browser does not leave the page. Links with a `?via=` list keep the list as hints for joining.

### 2.5 Line shapes

Matrix events become Wired line shapes inside `src/matrix` (decision 7). The rest of the app sees the lines it already knows: the same buffers, the same short labels (`[a3]`), the same cards and IRC rendering (decision 15), the same scrollback log region. No code outside `src/matrix` and `src/api/matrix` reads a raw Matrix event.

The mapping, as a rule:

- `m.room.message` with `m.text`, `m.notice` or `m.emote` becomes a post-like line; `m.image`, `m.video`, `m.audio` and `m.file` become a line with media. Media comes from the authenticated media endpoints of the account's own instance, and nothing autoplays.
- Edits (`m.replace`), redactions, reactions (`m.annotation`) and replies (`m.in_reply_to`) change the line they point at, the way edits, deletes and favourites change lines today.
- State events (joins, leaves, topic, name, avatar, power levels) become dim client-style lines.
- Typing notifications and read receipts update the room window's header and its unread count; they are not lines.

The event id is the line's identity. An unknown event type becomes one dim line naming its type, never an error.

### 2.6 Window kinds

Two window kinds exist (decision 13):

- `room`: one room, `{ kind: 'room', accountKey, target: <room id> }`. It shows the room's timeline, a header with name, topic and member count, and takes plain text like any window: text typed on the command line while it is focused is sent to the room. `//text` sends a literal leading slash.
- `rooms`: the room list, `{ kind: 'rooms', accountKey, target: null }`. It lists the account's joined and invited rooms with unread counts, and a row opens its `room` window by `placementFromClick` (decision 13). It has three groups (WFE-368): **Invites** (the room name, the inviter, and Accept, which joins, and Decline, which leaves), **Direct messages** (the rooms in `m.direct`, which the `matrix` slice keeps per account as `direct`) and **Rooms** (the rest). A joined row shows the room name, the unread count (`notification_count`) and a `!` when `highlight_count` is above 0; rows sort by the newest event, then by name. `openRoomsList(accountKey, placement)` (`src/state/roomsWindow.ts`) is the app action that opens it, in a split to the right by default.

Both take `--in <placement>`, have their own entry in `KIND_DEFAULTS`, are saved with the desk (decision 17) and restored when their account is signed in. Buffers, timelines and unread counts are never saved; a restored `room` window fills from sync again.

A third kind belongs to device verification (WFE-399):

- `verification`: one verification session, `{ kind: 'verification', accountKey, target: <session id> }`, titled `verify <user>`, a float by default (`KIND_DEFAULTS`). `src/app/useVerificationWindows.ts` opens it by itself when `onIncoming` (`src/matrix/crypto/verification.ts`) announces a request, placed by the reader's settings, and prints one line in the status window. `src/features/verification` shows the session phase by phase: **requested** (`<user> wants to verify <device>` with Accept and Decline, or the wait for the other side when the request is ours), **ready** (Compare emoji), **started** and **confirmed** (a wait, with Cancel), **showingEmoji** (the seven emoji large in a labelled list, each with its translated name, then "They match" and "They don't match"), **done** (Verified, Close) and **cancelled** (the reason in words, Close). Each button calls the module's `accept`, `startEmoji`, `confirmMatch`, `reportMismatch` or `cancel`. The window takes focus when it opens and when the phase changes; the emoji glyphs are `aria-hidden` and each row is read by its name. The emoji names are `features.verification.emoji.*` in `en.json`, found by the name the machine gives (the spec's English one). The session lives in memory only, so the desk does not save this kind. `/verify` (WFE-400, `requires: 'matrix'`) starts one: bare, it asks all the account's other devices; `/verify <deviceId>` one of them; `/verify @user:server` asks that user in their direct room, found or created by the helper `/query` shares (`src/commands/matrixDirectRoom.ts`) and not opened. The command reaches `requestOwnDevice` and `requestUser` through `context.verify` (`src/matrix/verifyStarter.ts`), opens the session's window as placed (`--in`, then the kind's setting, then a float), and says in one line when the machine is not open (another tab holds it, or it is still starting). The whois of a Matrix user has a Verify button that runs `/verify <user id>` through the line runner; for the viewer's own whois it verifies their other devices.

A fourth kind answers a Matrix client's account-management link (WFE-356):

- `matrixAccount`: `{ kind: 'matrixAccount', accountKey, target: <the request as a query string> }`, titled `matrix account`, a float by default (`KIND_DEFAULTS`). wired-be's `auth_metadata` names `{FRONTEND_BASE_URL}/matrix/account` as its `account_management_uri`; a client opens it with `?action=<action>` and, for a device action, `&device_id=<id>`. Startup's `pathToHash` keeps `/matrix/account?...` as the hash `#/matrix/account?...` (`parseMatrixAccountRoute` in `src/lib/matrixAccountRoute.ts`; a link with no action shows the sessions list), and `src/app/useMatrixAccountRoute.tsx` takes the hash out of the address bar and opens the window for the account signed in to this origin. With none the login box (`src/app/SignInGate.tsx`, shared with the app authorization) comes first and the window opens after it. `src/features/matrixAccount` has one translated screen per action: `org.matrix.profile` (the account's own `profile` window, the whois of WFE-379; there is no separate profile editor), `org.matrix.sessions_list` (`GET /v3/devices`), `org.matrix.session_view` and `org.matrix.session_end` (`GET /v3/devices/{id}`, and a button that sends `DELETE /v3/devices/{id}`; a link without `device_id` says so) and `org.matrix.cross_signing_reset` (a confirmation; on confirm `POST /api/v1/wired/matrix/cross_signing_reset`, with the `mfa_code` the reader typed when their account uses two-factor auth, then "Return to your Matrix client to finish."). Any other action gets one line naming it, as plain text. A device's name is chosen by whoever signed it in and is shown as text only. The desk does not save this kind.

A fifth kind belongs to recovery (WFE-392), the account's secret storage ("4S") and the recovery key that opens it:

- `recovery`: `{ kind: 'recovery', accountKey, target: null }`, titled `recovery`, a float by default and never saved with the desk. `src/app/useRecoveryOffer.ts` opens it, placed by the reader's settings, with one status line, when an account's cross-signing becomes `ready` (WFE-384) and `m.secret_storage.default_key` is not in its account data; it is an offer, never forced. `/recovery` (`requires: 'matrix'`, takes `--in`) opens it on demand. The window checks the account: with a default key it shows the key id and says the recovery key is not stored here and is never shown again; with none it offers **Set up recovery**. Setup (`src/matrix/crypto/recovery.ts`) takes the three cross-signing seeds from `exportCrossSigningKeys()`, makes a 32-byte key and writes, in order, `m.secret_storage.key.<keyId>` (the description, with the `iv` and `mac` check values), `m.cross_signing.master`, `.self_signing` and `.user_signing` (each `{ encrypted: { <keyId>: { iv, ciphertext, mac } } }`, the seed's unpadded base64 encrypted) and, last, `m.secret_storage.default_key`, so a setup that stops half way leaves no default key. The crypto is `src/crypto/secretStorage.ts` (HKDF-SHA-256 with a zero salt and the secret's name as info, AES-CTR with bit 63 of the IV cleared, HMAC-SHA-256 of the ciphertext; WebCrypto, because the wasm library has no secret-storage helpers) and `src/crypto/recoveryKey.ts` (`0x8B 0x01`, the key and a parity byte, base58, groups of four). The recovery key is shown once with Copy and Download (`recovery-key.txt`, from a blob), and Close stays off until "I have saved it" is ticked; until then the key waits in memory (`pendingRecoveryKey`), so closing the window another way does not lose it, and it is never written to storage.

A sixth kind lists the account's sessions (WFE-402):

- `devices`: `{ kind: 'devices', accountKey, target: <the account key> }`, titled `devices`, opened by `/devices` (`requires: 'matrix'`, placed by `--in`, the kind's setting or the default; `devicesWindowOpen`, `src/state/devicesWindow.ts`) and saved with the desk. It lists `GET /v3/devices` (`fetchDevices`, `src/api/matrix/deviceList.ts`): this session first, marked "this session", then the others by last seen, newest first, a session never seen last. Each row shows the display name, the device id, the last seen time as relative time (`formatAge`, `src/i18n/formatAge.ts`) and a verified or unverified mark from the account's Olm machine (`deviceTrust`, `src/matrix/crypto/deviceTrust.ts`: `isCrossSigningTrusted` per device; no mark while the machine is not open). **Rename** edits the name inline and sends `PUT /v3/devices/{id}`. **Verify** (other sessions not yet verified) runs `/verify <id>` through the line runner. **Sign out** (other sessions) sends `DELETE /v3/devices/{id}`; when the homeserver answers `uiaRequired`, which OAuth sessions do, the row says "Sign out this session from your account page" as a link to the account-management page (`accountPageUrl`, `src/lib/accountPage.ts`). This session offers Rename only. While `crossSigningState(accountKey)` is `needsVerification` a banner says so, with "Verify this session", which runs `/recovery` (the recovery window). The account-management route (`org.matrix.sessions_list`) opens this window instead of the older sessions screen.

A seventh kind restores a new device (WFE-396):

- `verifyDevice`: `{ kind: 'verifyDevice', accountKey, target: null }`, titled `verify this device`, a float by default and never saved with the desk. `src/app/useVerifyDeviceOffer.ts` opens it, placed by the reader's settings, when an account with a Matrix session reaches the cross-signing state `needsVerification` (WFE-384); `/verifysession` (`requires: 'matrix'`, takes `--in`) opens it on demand. The window offers **Use your recovery key** (only when the account has `m.secret_storage.default_key`; with no secret storage it offers only the second button) and **Verify with another device**, which starts the self-verification of `/verify` and hands over to the `verification` window. The key is typed in one field; the field is emptied on submit. `unlockWithRecoveryKey` (`src/matrix/crypto/recoveryUnlock.ts`) decodes it (a bad format or parity is one translated error), checks it against the `iv` and `mac` of `m.secret_storage.key.<id>` (a mismatch is "That recovery key doesn't match"), decrypts `m.cross_signing.master`, `.self_signing` and `.user_signing` (read through the valibot schemas of `src/api/matrix/secretStorage.ts`), gives the seeds to the machine with `importCrossSigningKeys`, signs this device (`Device.verify()` returns a signature upload, sent and marked) and drains `processOutgoing`. Then the state becomes `ready` and the listeners of `onRecoveryUnlocked(accountKey, cb)` are called, so the key backup restore can start. The key's bytes exist only inside that call and are zeroed when it ends; nothing is stored.

Commands live in the registry with `requires: ['matrix']`: `/rooms`, `/devices`, `/join`, `/part`, `/invite`, `/react`, `/redact`, `/verify` and the like. `/as @me@other.example <text>` acts as another account for one command, and a Matrix command acts as the account of the window it runs in. Joining and leaving (WFE-372): `/join <#alias:server | !roomid:server> [via server…]` joins and opens the room window (placed by `--in`, the `room` kind's setting or the default); a room the account is already in is only opened, and `M_FORBIDDEN`, `M_NOT_FOUND` and `M_UNKNOWN` each print one line. `/part [reason]` (alias `/leave`) leaves the room of the focused room window and closes it; elsewhere `/part <#alias|!id> [reason]` leaves the named room (an id may be an invite to turn down) and closes any window showing it. `/rooms` opens the rooms list (placed, default a split to the right). The room window's action bar has Leave, which runs `/part` through the line runner. `/join` and `/part` were aliases of `/tag` and `/close`; those aliases are gone, so a hashtag opens with `/tag` or `/t` and a window closes with `/close`. Tab after `/join`, `/part` or `/leave` completes `#` aliases of the joined rooms (`src/commands/roomAliasWords.ts`). Room moderation (WFE-373): `/invite @user:server`, `/kick @user:server [reason]`, `/ban @user:server [reason]`, `/unban @user:server` and `/topic [text]` act on the focused room window and are refused elsewhere with one line. Each checks the power levels locally first (`moderationRefusal`, `sendRefusal` in `src/state/matrixRoomPower.ts`) and sends nothing when they say no; the server still decides, and an `M_FORBIDDEN` prints one line. `@` completion offers the room's members.

Two more views of a room (WFE-379):

- `roomMembers`: who is in one room, `{ kind: 'roomMembers', accountKey, target: <room id> }`, opened by `/members` in a room window or by a click on the member count in its header (placed like a nick click). It fetches the full list with `GET /v3/rooms/{id}/members` when the roster is partial and folds it in (`matrixMembersLoaded`, `markComplete`). The joined members are grouped by power level (Admins from 100, Moderators from 50, Members) with the invited last; a row shows the display name, the user id and the presence dot when `/sync` reported a presence, and a click runs `/whois @user:server`. It splits to the right by default (`KIND_DEFAULTS`) and, like `room`, is not saved with the desk yet.
- Matrix `/whois @user:server`: a `profile` window whose target is the user id (and, after a space, the room that was focused when it was asked for). It shows the display name and avatar from `GET /v3/profile/{userId}` (the avatar through the authenticated media request), the user id, presence, the rooms the viewer shares with the user (from local state), and the actions: Message (`/query`), and Invite, Kick and Ban (`/invite`, `/kick`, `/ban`) when the power levels of the focused room allow them. A button runs the line a typed command would.

### 2.7 HTML

Matrix HTML (`org.matrix.custom.html`) is as hostile as fedi HTML and renders only through the one sanitizing component (decision 10). That component takes an allowlist; Matrix uses its own, the one the spec lists for `formatted_body`: `font`, `del`, `h1`-`h6`, `blockquote`, `p`, `a`, `ul`, `ol`, `sup`, `sub`, `li`, `b`, `i`, `u`, `strong`, `em`, `s`, `code`, `hr`, `br`, `div`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `caption`, `pre`, `span`, `details`, `summary`, with the spec's attributes only.

- Links keep `http`, `https`, `ftp`, `mailto` and `magnet` and nothing else, and always open with `rel="noopener noreferrer"` (a `matrix.to` link is turned into a route, section 2.4).
- An `img` keeps only an `mxc://` source, which the sanitizer moves to a `data-mxc` placeholder; the line view loads it through the authenticated media endpoints (section 2.9). No other image source survives.
- `data-mx-bg-color` and `data-mx-color` are checked against a colour pattern and mapped onto theme tokens, so no colour or font name reaches the DOM outside `src/theme/tokens.css`.
- `mx-reply` fallbacks are stripped; the reply is drawn from `m.in_reply_to`.
- A message with no `formatted_body` is plain text, never HTML.

### 2.8 Sync

Sync is the spec `/v3/sync`, a long poll. One loop per account runs in `src/matrix`: it sends `since`, `timeout` and a filter that asks only for what the open windows and the room list need, uploaded once per account (`WIRED_SYNC_FILTER`: 30 timeline events, lazy-loaded members, no left rooms; `filterIdFor` in `src/api/matrix` keeps the id in `sessionStorage` through a `src/storage` session store the caller passes in, and uploads again when the homeserver answers 404 for it), applies the response to the room models, and sends the next `since`. The `next_batch` token is kept in memory; a reload starts with an initial sync.

- A network error or a 5xx waits with exponential backoff and a cap, then retries; a 401 goes through the token refresh of decision 8, then signs the account out of Matrix on a second 401.
- A 429 waits the `retry_after_ms` the server names.
- The loop stops when the account signs out, when the tab loses the crypto lock for good, and when the page unloads.
- To-device events and one-time key counts are handed to `src/crypto` before the room events of the same response are applied, so a room key and the message that needs it arrive in the right order.
- **The engine** (`src/matrix/syncEngine.ts`, WFE-362): `startSync(session, dispatch)` returns `stop()`. The first request has no `since` and a 0 timeout; every later one sends the last `next_batch` with a 30 s timeout. After each response the loop hands the raw sections to the listeners of `src/matrix/syncEvents.ts` (`onSync`: `to_device`, `device_lists`, the key counts, global `account_data`; none of it enters app state), then dispatches one `matrixSynced { accountKey, response }` action, plus a warning line in the status window for each dropped room. Failures wait 1, 2, 4, 8, then 16 s (longer when a 429 names `retry_after_ms`); a success resets the wait. An `M_UNKNOWN_TOKEN` that reaches the loop means the session's refresh failed and the account is expired, so the loop ends. `stop()` aborts the request in flight. The calls go through the session's bound `request` (`BoundMatrixSession` in `src/api/matrix/request.ts`), so they refresh the token like every other Matrix call.
- **App state**: the `matrix` slice of `AppState` (`src/state/matrixSync.ts`) holds, per account key, the joined rooms (`MatrixRoom`: state, timeline, members, unread counts) and the invites. `matrixSynced` applies `rooms.join` and `rooms.invite` into the pure models; a room in `rooms.leave` is dropped, and signing out drops the account's entry.
- **Mentions** (WFE-381): after `matrixSynced` the loop dispatches one `matrixMentions { accountKey, notifications }` when a message of the response mentions the user (`src/matrix/mentions.ts`, `mentionsMe`: `m.mentions.user_ids`; `m.mentions.room` when the sender's power level allows `notifications.room`; for a message without `m.mentions`, the user id or display name in the body; never your own messages or `m.replace` edits). Each becomes a `matrix_mention` notification (room name, sender, body) that joins the account's notifications window and the feeds with its `notifications` source, and counts toward unread and highlight like a fedi mention. A room window that is focused and scrolled to the bottom reports itself to `src/matrix/roomFocus.ts` and gets none. The line's click points the address bar at `#/!room/$event` (`src/matrix/roomRoute.ts`).
- **Scrollback** (WFE-370): a room window pages `/v3/rooms/{id}/messages` (`dir=b`, 30 events, `WIRED_TIMELINE_FILTER`: lazy-loaded members) from its timeline's tokens, through `useRoomHistory` (`src/features/room`). Scrolling to the top of the log, `/more` (`/older`) and its key ask for one page from `backToken`; the `…` button at the gap asks from `gapBefore` page after page until a page reaches events already held (or has no `end`), and the gap closes. Each page arrives as one `matrixPaged { accountKey, roomId, mode, from, page }` action; a page whose `from` is no longer the timeline's token is ignored, its `state` goes to `applyMemberEvents`, and the timeline's `gapAnchor` (the first event after the gap) says where gap events go. One request runs at a time per window; a failure shows one line with a retry, and a page with no `end` leaves "Beginning of the room".
- **Wiring**: `useMatrixSyncs` (`src/app`) keeps one loop per signed-in, not expired account that has a Matrix session, and stops it on sign-out, expiry and unmount. A token refresh does not restart it.
- The response is parsed by `SyncResponseSchema` (`src/api/schemas/matrix/sync.ts`, WFE-353). Every event keeps the object it came from as `raw`, which is what `src/crypto` gets. A section the spec marks optional reads as empty; `state_after`, the summary's counts and the unread counts stay absent when absent, because absence means "unchanged". A room that fails its schema is left out of `rooms`, and `dropped_rooms` holds a ready client message for each, which the sync loop prints into the status window.

### 2.9 Media

Matrix media is `mxc://<server>/<mediaId>`, fetched from the account's own homeserver at `GET /_matrix/client/v1/media/download/{server}/{mediaId}` or `/thumbnail/...?width=&height=&method=` with the bearer token (`fetchMedia`, `src/api/matrix/media.ts`; `parseMxc`, `src/lib/mxc.ts`, checks the server name and media id charset first). A plain `<img src>` cannot send the header, so the bytes become a blob and are shown through an object URL, and the CSP's `blob:` sources in `img-src` and `media-src` allow it.

- One in-memory LRU of object URLs (`src/views/matrixMediaCache.ts`, 64 files) is keyed by homeserver, address and size. A file shown twice is fetched once; an evicted URL is revoked as soon as no view holds it, and a URL still in view is revoked when its last view goes. A failed fetch is not cached.
- The views load through the session of the surrounding `MatrixMediaProvider` (`src/views/MatrixMediaContext.tsx`), which the shell mounts around windows with the account's session (`useMatrixSession` supplies the session; nothing mounts it yet); without one media shows `[media unavailable]`, as it does for a failed fetch.
- `m.image` is a 320×240 `scale` thumbnail whose click opens the `media` window of the address at full size, placed by the click (decision 13). `m.video` and `m.audio` show the sender's poster and a play button, fetch the file only on the click, and show the browser's own player: nothing autoplays. `m.file` shows its name and size with a download button (blob plus a `download` link). Sensitive media sits behind the same cover as a post's attachments and is not fetched until opened (decision 15).
- Sending files (WFE-388): in a focused room window `/attach`, a drop or a paste only holds the `File` on the command line's media (`src/state/heldFiles`); nothing goes to the instance. The next post carries them as `draft.files`, and `src/matrix/sendFiles.ts` shows one echo per file, uploads each with `uploadMedia` (`POST /_matrix/media/v3/upload?filename=`, refused locally above `m.upload.size` from `/_matrix/client/v1/media/config`) and sends one `m.image`, `m.video`, `m.audio` or `m.file` event per file, in order; typed text follows as a separate `m.text`. An image over 800 px also gets a canvas-made thumbnail (`thumbnail_url`, `thumbnail_info`); alt text goes in an image's `body`, its name in `filename`. A failed file keeps its echo; `retrySend` reuses the transaction id and uploads again only if the upload failed. Encrypted rooms are refused as for text.
- Avatars use `MatrixAvatar`: a 32×32 `crop` thumbnail in lists, 96×96 in a room header.

### 2.10 Presence

WiredFE sends the reader's presence and shows other people's (WFE-378, client-server API `presence`).

- **Sending.** Every `/sync` carries `set_presence` (`startSync`'s `presence` dependency, read before each request): `online` while the page is visible (Page Visibility API) and the reader used it in the last five minutes, `unavailable` otherwise. Use means a key, pointer, wheel or touch event on the document, or the page coming back into view (`src/matrix/activity.ts`, `outgoingPresence`). The loop sends the new value with its next request, so a change reaches the server within one long poll (30 s).
- **`/away [message]`, `/back`.** `/away` puts `unavailable` with the message as `status_msg` (`PUT /v3/presence/{userId}/status`, `setPresenceStatus` in `src/api/matrix/presence.ts`) and the loop keeps sending `unavailable`, whatever the page does, until `/back`, which puts `online`, clears the status message and lets the loop follow the page again. Both have `requires: 'matrix'` and act as the account of the window they run in. The away flag lives in memory (`src/matrix/outgoingPresence.ts`); a reload forgets it.
- **`matrixShareActivity`** (a `/set` knob, default on): off sends `set_presence=offline` on every sync, and `/away` and `/back` still set the server's copy.
- **State.** The `presence` map of each account's `matrix` slice holds the latest `m.presence` per user id (`src/state/matrixPresence.ts`); `presenceFor` reads a user nobody sent a presence for as `offline`.
- **Showing.** `PresenceDot` (`src/ui`) is a glyph whose shape says the state (`●` online, `◐` away, `○` offline) with the word as its accessible name; colour is a second cue only (decision 16). `MatrixMemberList` (`src/views`) shows a dot, the name from `displayNameFor` and the status message for each joined member. The `room` window's header uses `PresenceDot` for the other person of a DM.

### 2.11 Typing notifications

WiredFE shows who is typing in a room and tells the room when the reader types (WFE-376, client-server API `typing`).

- **State.** Each joined room of the `matrix` slice holds `typing`, the user ids of the latest `m.typing` in a sync's `ephemeral.events`; it replaces the previous list, and a sync without one leaves it (`src/state/matrixTyping.ts`).
- **Showing.** The `room` window has a muted `aria-live="polite"` line under its log: "alice is typing…", "alice and bob are typing…", "several people are typing…" from three on. Names come from `displayNameFor`; the reader is left out (`src/features/room/roomTyping.ts`, `TypingLine`).
- **Sending** (`PUT /v3/rooms/{roomId}/typing/{userId}`, `setTyping` in `src/api/matrix/typing.ts`). While the command line holds a message and a `room` window is focused, `typing: true` (timeout 30000) goes out when typing starts and at most once every 20 s while it goes on; `typing: false` when the line is cleared or sent, when focus leaves the window, or when the shell goes (`src/matrix/typingNotifier.ts`, `src/app/useTypingNotifier.ts`). A line that starts with a single `/` is a command and never sends; `//text` is a message.
- **`matrixSendTyping`** (a `/set` knob, default on): off sends nothing, and stops a notice already started.

### 2.12 Sending text

Plain text typed while a room window is focused goes through the window's `onPost` (`src/features/room/roomPost.ts`) to `sendText` (`src/matrix/send.ts`, WFE-371). `//text` sends a literal leading `/` (the input rule of the command line); `/me <text>` (`requires: 'matrix'`, active window must be a room) sends `m.emote`.

- The message shows at once as a pending local echo (`matrixEcho` action, `src/state/matrixEcho.ts`), then `PUT /v3/rooms/{id}/send/m.room.message/{txnId}` sends it. The echo stays until `/sync` brings the server's copy, whose `unsigned.transaction_id` replaces it. A failure marks the echo failed; `retryText` sends it again under the same txn id, so the server de-duplicates.
- `M_LIMIT_EXCEEDED` waits `retry_after_ms` (1 s when absent, at most 30 s) and retries once by itself under the same txn id.
- Text that holds Markdown (`src/lib/matrixMarkdown.ts`: code, links to `http`, `https` and `mailto`, bold, italic, line breaks) also carries `format: org.matrix.custom.html` and a `formatted_body`; everything else in it is escaped. Plain text is sent without HTML.
- A room with `m.room.encryption` gets the message encrypted (`src/matrix/crypto/roomEncrypt.ts`): the full member list, a key claim, the room key shared by to-device messages (the invited members too unless history is for joined members only), then `m.room.encrypted` under the same transaction id; one message of a room at a time. Nothing goes in plaintext. If another tab holds the machine the send is refused ("encryption is active in another tab").
- Attachments in an encrypted room (`src/crypto/attachments.ts`, `src/matrix/placeFile.ts`, WFE-395): each file, and the thumbnail of a big image, is encrypted with a random AES-256-CTR key (a 16-byte IV, the low 8 bytes zero) before upload; the ciphertext goes up as `application/octet-stream` and the event carries `file` (`url`, `key`, `iv`, `hashes.sha256`, `v: "v2"`) in place of `url`, and `info.thumbnail_file` in place of `thumbnail_url`, then goes out encrypted like text. To show one, the media views fetch the mxc, check the SHA-256 first (a mismatch shows "This file could not be verified" and nothing else), decrypt, and make a blob of the `info.mimetype`; the blob is cached like any media, keyed by the mxc. Keys live only in memory: the media window finds the key of the file it shows in a registry the lines fill as they render.

### 2.13 Replies, edits and redactions

The lines of a room window carry short labels (`[a3]`) from the window's label book, filled by `useRoomLabels` (`src/features/room`, action `labelIds`) with the ids of the sent messages in the order they are first shown. `/reply`, `/edit` and `/delete` take a label as for a fedi post (WFE-385); in a room window `src/commands/matrixTarget.ts` resolves it to `{ kind: 'matrix', accountKey, roomId, eventId }` and `src/commands/matrixMessage.ts` acts. Any other post command refuses a message label in one line.

- **Reply**: `/reply a3 text` sends `m.relates_to: { 'm.in_reply_to': { event_id } }` and `m.mentions.user_ids: [original sender]`, with no fallback body. The line shows "↳ replying to name: excerpt", a button that scrolls to the answered message; when that message is not on the page it reads "↳ replying to a message". With no text the command line is filled with `/reply a3 `.
- **Edit**: `/edit a3 text` on the account's own message sends an event with `m.new_content`, `m.relates_to: { rel_type: 'm.replace', event_id }` and a `body` of `* text` (no local echo; the line changes when `/sync` brings the edit). Another user's message is refused locally. With no text the command line is filled with `/edit a3 `.
- **Delete**: `/delete a3 [reason]` redacts (`PUT .../redact/{eventId}/{txnId}`): the account's own message always, another user's only at the room's `redact` level (50 by default). A redaction in `/sync` strips the target's content and keeps the redaction as `unsigned.redacted_because`; the line reads "[message deleted]", with the reason when the redaction gave one.

### 2.14 Reactions

WiredFE shows and sends Matrix reactions (WFE-386, client-server API `event_annotations`).

- **Counting.** `reactionsByEvent` (`src/state/matrixReactions.ts`) counts the `m.reaction` events of a room's timeline (`m.relates_to: { rel_type: "m.annotation", event_id, key }`) per target event and key: the count, the user ids, and the reader's own reaction event id. The server's bundled aggregations are not used. A user counts once per key, so a second reaction of the same key is ignored; a redacted reaction (the sync applies `m.room.redaction` to the timeline, `applyRedaction`) no longer counts. A reaction event is not a line: `roomItems` puts the counts on the `reactions` of the message line it points at.
- **Labels.** The messages of a room window carry the short labels of 2.13 (`[a3]`), so `/react a3 👍` can name one.
- **Chips.** `MatrixReactions` (`src/views`) draws a chip under the line, the fedi `ReactionChip` inside a toggle button (`aria-pressed` for the reader's own). A click sends `m.reaction`, or redacts the reader's own reaction event (`toggleReaction`, `src/api/matrix/reactions.ts`; `reactInRoom`, `src/features/room`). The `☺` button opens the emoji picker and runs `/react <label> <emoji>` through the line runner.
- **Commands.** In a room window `/react <label> <emoji>` sends the reaction (nothing is sent when the reader already has it) and `/unreact <label> <emoji>` redacts it (`src/commands/matrixReaction.ts`). Elsewhere both stay the fedi commands.
- **Encrypted rooms** are refused, as sending text is, until the encrypted path exists. A failure prints one line into the window.

### 2.15 Read state

WiredFE marks Matrix rooms read and shows where the reader left off (WFE-377, client-server API "Receipts" and "Read markers").

- **Sending.** While a `room` window is on the active desktop, is the focused one and its log is scrolled to the newest line, the newest event the server has confirmed goes out as `POST /v3/rooms/{roomId}/read_markers` with `m.fully_read` and `m.read` (`src/features/room/useReadMarkers.ts`, `sendReadMarkers` in `src/api/matrix/readMarkers.ts`). A local echo is never marked (`newestSentEventId`). At most one call per two seconds per window: an event that arrives sooner waits, and the newest one wins (`useThrottledMarker`). `Scrollback` reports whether it is at the bottom through `onBottomChange`.
- **`matrixPrivateReceipts`** (a `/set` knob, default off): on sends `m.read.private` in place of `m.read`, so other users never see what the reader has read. `m.fully_read` is always sent.
- **State.** A joined `MatrixRoom` holds `fullyRead` (the event of the `m.fully_read` account data) and `receipts` (each other user's newest public, main-timeline `m.read`, from the room's `ephemeral` events; `src/state/matrixReceipts.ts`).
- **Divider.** The log draws a "New since you were here" rule under the event `m.fully_read` was on when the window first showed the room. It stays there while the reader reads, and is not drawn under the newest line or when the event is not in the loaded timeline.
- **Unread counts.** When a response carries a room's `unread_notifications`, its window's unread count becomes `notification_count` and its highlight `highlight_count > 0`, unless the window is on screen (`src/state/matrixUnread.ts`). The status line and the rooms list read the same counts.
- **Seen by.** Under the reader's own last message a dim "seen by N" button names the other users whose receipt is on that message or a later event; the names are its description and show on hover and keyboard focus (`src/features/room/seenBy.ts`).

## 3. Layers

Matrix adds two layers to the list in `AGENTS.md`, both enforced by `eslint-plugin-boundaries` like the others (`tooling/eslint/layers.js`):

- `src/matrix/`: the session (sign-in scopes, discovery, device id), the sync engine, the room models' reducers and glue between them, event-to-line mapping, and the crypto glue that feeds `src/crypto` and applies what it returns. It is the only layer that decides what Matrix does.
- `src/crypto/`: the wasm wrapper. It imports `@matrix-org/matrix-sdk-crypto-wasm`, owns the per-account IndexedDB store and the Web Locks lock, and exposes a small typed interface (`encrypt`, `decrypt`, `receiveSyncChanges`, `outgoingRequests`, and so on). It knows nothing of rooms, windows or React.

Network calls stay in `src/api/matrix/`: the well-known fetch, `/v3/sync`, sending, state, media, key upload and query, and every other request, each with a valibot schema parsing the response before anything else sees it. `fetch` is banned outside `src/api` (AGENTS.md), and the crypto layer's requests are sent by `src/api/matrix/` for it.

Every call goes through `matrixRequest(session, request)` in `src/api/matrix/request.ts`, which sends to `<baseUrl>/_matrix/client<path>` with the bearer token and returns the schema-validated body or an `ApiError`. A Matrix error response (`{errcode, error}`) is the `matrix` variant of `ApiError`, carrying its HTTP status and a typed `MatrixError` (`limit-exceeded` with `retryAfterMs`, `unknown-token` with `softLogout`, `forbidden`, `not-found`, `unknown`, or `other` keeping its `errcode`). A 401 `matrix` error triggers `withFreshToken` like a fedi 401; the caller builds the `MatrixSession` from the token that function hands it. `newTxnId()` makes transaction ids, and `src/api/matrix/event.ts` holds the shared event schemas.

The encryption endpoints (`keys.ts`, `toDevice.ts`, `crossSigning.ts`, `keyBackup.ts`, `devices.ts`) go through `matrixRawRequest` in `raw.ts` instead: the crypto machine's request bodies are JSON text and it wants the raw response text, so the body is sent unchanged and a 2xx returns `{ status, body }` with no schema. Non-2xx answers are `ApiError`s as above. The calls that can demand user-interactive auth (`uploadDeviceSigning`, `deleteDevice`) go through `matrixRawUiaRequest` in `uia.ts`, where a 401 with `flows` is the typed `uiaRequired` outcome and a 2xx is `done`.

Pure room and timeline models live in `src/state/`: a room's members, state map, timeline ordering and gaps, unread and highlight counts, and the reducer that applies a sync response. They have no React, no I/O and no Matrix wire format beyond the parsed types.

Imports go downward only:

- `src/matrix` may import `src/crypto`, `src/api`, `src/state`, `src/accounts`, `src/capabilities`, `src/storage`, `src/lib`, `src/i18n` and `src/config`.
- `src/crypto` may import `src/lib` and `src/i18n`, and nothing else in the app.
- Features (`src/features/room`, `src/features/rooms`) and `src/app` may import `src/matrix`; `src/api`, `src/state` and `src/ui` may not.
- Only `src/crypto` may touch IndexedDB, and only `src/crypto` may import the wasm package. Both are ESLint rules, like the existing bans on `fetch` and `localStorage`.

The window kinds' views are vertical slices in `src/features/room/` and `src/features/rooms/`; they render, and `src/matrix` and `src/state` hold the logic.

## 4. Conventions

- **Text.** Every user-facing string goes in `en.json` (decision 19), under the `matrix` area for `src/matrix` and under `features.room.*` and `features.rooms.*` for the views. That covers error lines, state-event lines (`{actor} joined`), the locked-room note, command summaries and usage. Nothing from a Matrix server is translated: room names, topics, display names, bodies and user ids pass through as arguments. Never edit a non-English locale file.
- **Fixtures.** Matrix fixtures are hand-written from the spec examples under `../matrix-spec/data/api/client-server/` and live in `src/api/fixtures/matrix/`. A fixture keeps the example's shape and values, trimmed to what the test needs; it is never recorded from a live server, because a recording holds real ids and tokens. A fixture's file name mirrors the spec file it came from (`sync.json`, `well_known.json`). Tests of the schemas and of event-to-line mapping read these fixtures and assert the internal shape.
- **Time.** Tests never wait on real time. The sync loop runs under `vi.useFakeTimers()`: the test advances the clock to trigger a retry or a backoff, and awaits the specific promise or element otherwise. No `setTimeout` sleeps.
- **No real network or crypto store.** Tests inject the HTTP client; the wasm wrapper has a fake with the same typed interface, and `src/crypto`'s own tests replace IndexedDB and `navigator.locks` with in-memory stand-ins.
- **Coverage.** The gate of AGENTS.md applies unchanged: every statement, function and branch arm on a changed line runs in a test, and coverage-ignore comments stay banned. Sync error paths, backoff, 401 and 429 handling and the lock-lost path are tested like the happy path.
- **Naming.** Modules are `camelCase`, components `PascalCase`, window kinds `room` and `rooms`, the capability `matrix`, commands lowercase words. Matrix identifiers (`!room:server`, `$event`, `#alias:server`, `@user:server`) are branded string types in `src/lib`, never bare `string` outside the parsing code.
- **Security.** A Matrix id, a body, a topic or a display name is hostile text from a server. HTML goes through the sanitizer (section 2.7), links through the web-URL check of decision 4, and nothing is ever put in `innerHTML`. Keys, tokens and decrypted content are never logged.
- **Size.** The file, function and statement limits of AGENTS.md hold. Split along the layers above, not by squeezing code.

## 5. Where decisions live

`ARCHITECTURE.md` decision 20 names this file. The numbered decisions it amends or leans on:

- Decision 2: the `wired.crypto.*` chunk.
- Decision 4: the Matrix routes.
- Decision 5: the `matrix` capability.
- Decision 8: the sign-in scopes.
- Decision 13: the `room` and `rooms` window kinds.
- Decision 10: the sanitizing component and its Matrix allowlist.
- Decision 7: event-to-line mapping.
