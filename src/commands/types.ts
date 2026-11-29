/**
 * The vocabulary of the command layer (decision 6): one CommandDefinition per
 * action is the single source for the command line, /help, tab completion,
 * the keymap and click targets. Each command lives in its own file under
 * defs/ and self-registers by exporting `command`; definitions.ts collects
 * them and registry.ts indexes the result.
 *
 * This module holds the types of the layer, including the registry shape, so
 * that commands and the registry do not have to import each other; the
 * key-binding types live in bindingTypes.ts.
 */

import type { CommandBinding, Keymap } from './bindingTypes';
import type { PresenceSetter } from './presenceTypes';
import type { AccountStore } from '../accounts/accountStore';
import type { SyncStore } from '../accounts/syncPrefs';
import type { Capabilities, Requirement } from '../capabilities/capabilities';
import type { WiredConfig } from '../config/schema';
import type { DeviceClass } from '../lib/deviceClass';
import type { VerifyCalls } from '../lib/verifyStart';
import type { AppState } from '../state/appState';
import type { Draft } from '../state/draft';
import type { Carried } from '../state/mediaReview';
import type { AppAction } from '../state/reducer';
import type { SyncRequest } from '../state/syncStatus';
import type { Store } from '../storage/store';
import type { WindowsState } from '../windows/model';
import type { WindowsAction } from '../windows/reducer';

/** What running a command achieved: success, or a message to show the user. */
export type CommandOutcome =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/** What a post answers: null when sent, why it was not, or `cancelled` at the alt-text review (WFE-294). */
export type PostAnswer = string | null | { readonly cancelled: true };

/** How a client message is emphasised in the window it is printed into. */
export type PrintLevel = 'info' | 'warn' | 'error';

/** All commands, ready for the command line, /help, completion and the keymap. */
export type Registry = {
  /** Every command, sorted by name. */
  readonly commands: readonly CommandDefinition[];
  /** Every name and every alias, mapped to the definition it belongs to. */
  readonly byName: ReadonlyMap<string, CommandDefinition>;
  /** Commands the active backend cannot do (WFE-172), so typing one says why. */
  readonly hidden?: ReadonlyMap<string, CommandDefinition>;
};

/**
 * Everything a command may do: talk to the user, read the commands (only those
 * the active backend can do, WFE-172), change windows and app state, post,
 * rewrite the command line, attach media (WFE-126), read key bindings
 * (WFE-130), navigate, and reach the stores and the build configuration. The
 * app builds one per run.
 */
export type CommandContext = {
  /** Print a client message into the active window; no level means `info`. */
  readonly print: (text: string, level?: PrintLevel) => void;
  /** Every registered command, for /help, completion and command lookups. */
  readonly registry: Registry;
  /** The window list as it is while the command runs. */
  readonly windows: WindowsState;
  /** Ask the window layer to change: open, close, activate, move, mark read. */
  readonly dispatchWindows: (action: WindowsAction) => void;
  /** Empty the scrollback of the active window (`/clear`). */
  readonly clearActiveWindow: () => void;
  /** The whole app state as it is while the command runs. */
  readonly state: AppState;
  /** Ask the application's one reducer for a transition. */
  readonly dispatch: (action: AppAction) => void;
  /** The current moment, so printed lines and posts can be stamped. */
  readonly now: () => Date;
  /** Posts through the active window (its kind's post handler). Resolves to a {@link PostAnswer}. */
  readonly post: (draft: Draft) => Promise<PostAnswer>;
  /** Replaces the command-line text (used by prefill hotkeys and /edit). */
  readonly setInput: (text: string) => void;
  /** What the command line holds now, so `/compose` can take a half-typed post. */
  readonly line: string;
  /**
   * The media waiting for the next post (WFE-126): {@link pick} opens the
   * app's file dialog asking for alt text to give whatever is chosen,
   * {@link clear} drops everything pending, and {@link pending} is the ids of
   * the ready ones, what a post without its own media ids carries.
   */
  readonly attachments: {
    readonly pick: (description: string) => void;
    readonly clear: () => void;
    readonly pending: readonly string[];
  };
  /**
   * The gate of every post that may carry the pending media (WFE-290):
   * {@link draft} with their ids after the reader reviewed the alt text of any
   * without one and it was sent (`carried`); the reader's cancel of the review
   * (`cancelled`, WFE-294: a silent stop); or why the alt text was refused.
   */
  readonly carryMedia: (draft: Draft) => Promise<Carried>;
  /** The keys layer's helpers (WFE-130): chord parsing, the insert-mode guard, the effective keymap. */
  readonly keys: {
    /** Binding text of one or more chords (`w v`) to its canonical sequence; null when unbindable. */
    readonly parseChord: (text: string) => string | null;
    /** Whether the sequence's first chord would swallow typing in insert mode. */
    readonly blocksTyping: (chord: string) => boolean;
    readonly keymap: Keymap;
  };
  /** Sets an account's Matrix presence for `/away` and `/back` (WFE-378): null when set, else why not. */
  readonly setMatrixPresence: PresenceSetter;
  /** The calls of `/verify` (WFE-400). */
  readonly verify: VerifyCalls;
  /** Goes to a view by URL, e.g. a hash route (decision 4). */
  readonly navigate: (url: string) => void;
  /** Where the page is right now, for building and comparing URLs. */
  readonly page: { readonly origin: string; readonly pathname: string };
  /** The class of the device running the app (decision 17). */
  readonly deviceClass: DeviceClass;
  /** Asks the desk sync for a pull, or a pull then a push (decision 17). */
  readonly requestSync: (request: SyncRequest) => void;
  /** The build-time configuration of this bundle (decision 3). */
  readonly config: WiredConfig;
  /**
   * Set while a command runs for another that places its window itself
   * (`/vsplit`, `/float`): the window opens it asks for go to
   * {@link dispatchWindows} as they are, whatever `--in` or the settings say.
   */
  readonly placedByCaller?: true;
  /** The persisted stores a command may read and write (decision 10). */
  readonly stores: {
    readonly apps: Store;
    readonly login: Store;
    readonly accounts: AccountStore;
    readonly settings: Store;
    /** Which accounts hold the synced desk, local only (decision 17). */
    readonly sync: SyncStore;
    /** Per-session store (`sessionStorage`) of the instance profiles detected this session (decision 5). */
    readonly profiles: Store;
  };
};

/** One command, exactly as a file in defs/ exports it. */
export type CommandDefinition = {
  /** The name without its slash: a letter, then letters, digits, hyphens. */
  readonly name: string;
  /** Alternative names, each matching the same pattern as {@link name}; none when omitted. */
  readonly aliases?: readonly string[];
  /** How to call it, one line, e.g. `/win <number>`. */
  readonly usage: string;
  /** One line for /help. */
  readonly summary: string;
  /** Do the thing. `args` is the raw argument text after the name. */
  readonly run: (args: string, context: CommandContext) => Promise<CommandOutcome>;
  /** Default key bindings this command declares; absent means none. */
  readonly bindings?: readonly CommandBinding[];
  /** Flags the backend must all carry for the command to exist (WFE-172); absent: any backend. */
  readonly requires?: Requirement | readonly Requirement[];
  /** The {@link usage} for a backend's capabilities (null: unknown); absent: always {@link usage}. */
  readonly usageFor?: (capabilities: Capabilities | null) => string;
};
