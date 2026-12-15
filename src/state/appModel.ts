/**
 * The shape of the whole application's state (AGENTS.md "Layout"): types only.
 * The reducer that moves it is ./appState.
 */

import type { AccountPick } from './accountPick';
import type { Alert } from './alerts';
import type { Buffer } from './buffer';
import type { ConnectedConsentState } from './connectedConsent';
import type { DraftSlices } from './draftSlices';
import type { FilterSlice } from './filterState';
import type { FollowOutcomes } from './followRequests';
import type { ListsSlice } from './lists';
import type { PlaceRequestSlice } from './placeRequest';
import type { PostLanguages } from './postLanguage';
import type { RecipientListSlice } from './recipientList';
import type { ReportRequest } from './report';
import type { Settings } from './settings';
import type { SyncStatus } from './syncStatus';
import type { UnreadState } from './unreadCounts';
import type { StoredAccount } from '../accounts/accountStore';
import type { Account } from '../api/schemas/account';
import type { InstanceProfile } from '../capabilities/detect';
import type { DesktopsState } from '../windows/desktops';
import type { WindowsState } from '../windows/model';

/**
 * Which mode the keyboard is in: typing into the command line, or single keys
 * acting. src/keys owns the same union as `InputMode`; this layer may not
 * import it, so the state names its own and src/app is where the two meet.
 */
export type InputModeState = 'insert' | 'navigation';

/** Everything the shell renders, as one value. */
export type AppState = DraftSlices &
  FilterSlice &
  ListsSlice &
  UnreadState &
  PlaceRequestSlice &
  RecipientListSlice & {
    /** The numbered windows and which one is shown (src/windows). */
    readonly windows: WindowsState;
    /** The desktops: split trees of panes and floats, one active (src/windows). */
    readonly layout: DesktopsState;
    /** One scrollback per window, by window id; always holds the status window's. */
    readonly buffers: ReadonlyMap<string, Buffer>;
    /** The signed-in accounts, in order added. */
    readonly accounts: readonly StoredAccount[];
    /** The account commands act as; null while nobody is signed in. */
    readonly activeAccountKey: string | null;
    /** Keys of accounts whose token was refused and could not be refreshed. */
    readonly expired: ReadonlySet<string>;
    /** Signed-out keys refused a read, until answered (./anonRefusal). */
    readonly anonRefused: ReadonlySet<string>;
    /** What each instance turned out to be, by origin (decision 5). */
    readonly profiles: ReadonlyMap<string, InstanceProfile>;
    /** The profiles saved this session, by profile url (./accountUpdated). */
    readonly savedProfiles: ReadonlyMap<string, Account>;
    /** Whether the browser tab is visible and its window focused (decision 21). */
    readonly tabAttended: boolean;
    readonly mode: InputModeState;
    readonly settings: Settings;
    /** What the desk sync reports about itself (decision 17). */
    readonly sync: SyncStatus;
    /** The client-message counter: every printed line is keyed by its value. */
    readonly seq: number;
    /** The modal alerts the error lines raised, oldest first; the head is on screen (./alerts). */
    readonly alerts: readonly Alert[];
    /** The account picker's open question, or null. */
    readonly accountPick: AccountPick | null;
    /** Whether the start menu is open. */
    readonly startMenu: boolean;
    /** Whether the language list is open (WFE-310). */
    readonly languageMenu: boolean;
    /** The follow requests answered this session (./followRequests). */
    readonly followRequests: FollowOutcomes;
    /** The open report, or null. */
    readonly report: ReportRequest | null;
    /** Each account's posting language, in memory (./postLanguage). */
    readonly postLanguage: PostLanguages;
    /** Each account's Connected consent, in memory (./connectedConsent). */
    readonly connectedConsent: ConnectedConsentState;
    /** Whether the default timeline is still to be opened (./defaultTimelinePending). */
    readonly defaultTimelinePending: boolean;
  };
