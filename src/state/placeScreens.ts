/**
 * What the mounted windows tell the reading place (decision 22): which entry
 * each shows at its bottom, and the jumps asked of them. A jump waits until a
 * window of that id takes it, so it reaches one that is only being opened.
 */

/** One mounted scrollback. */
type PlaceScreen = { readonly bottomEntry: () => string | null };

/** Where a mounted window keeps its scrollback, empty while it has none. */
type ScreenRef = { readonly current: PlaceScreen | null };

/** A window asked to take the reader to a place. */
export type Jump = {
  readonly accountKey: string;
  readonly place: string;
  /** Whether the window was already filled, so it may have to catch up first. */
  readonly catchUp: boolean;
};

/** The mounted windows and their jumps. */
export type PlaceScreens = {
  /** Register a mounted window; answers how to take it out again. */
  readonly mount: (windowId: string, screen: ScreenRef) => () => void;
  /** The bottom entry of every mounted view of the window that shows one. */
  readonly bottomEntries: (windowId: string) => readonly string[];
  readonly jump: (windowId: string, jump: Jump) => void;
  /** The jump the window has yet to make, or null. */
  readonly jumpOf: (windowId: string) => Jump | null;
  /** The window made `jump`; a newer one asked meanwhile stays. */
  readonly landed: (windowId: string, jump: Jump) => void;
  /** Hear of jumps asked and made; answers how to stop. */
  readonly subscribe: (listener: () => void) => () => void;
};

/** No windows and no jumps yet. */
export function createPlaceScreens(): PlaceScreens {
  const mounted = new Map<ScreenRef, string>();
  const jumps = new Map<string, Jump>();
  const listeners = new Set<() => void>();
  const told = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };
  return {
    mount: (windowId, screen) => {
      mounted.set(screen, windowId);
      return () => {
        mounted.delete(screen);
      };
    },
    bottomEntries: (windowId) =>
      [...mounted]
        .filter(([, id]) => id === windowId)
        .map(([screen]) => screen.current?.bottomEntry() ?? null)
        .filter((entry) => entry !== null),
    jump: (windowId, jump) => {
      jumps.set(windowId, jump);
      told();
    },
    jumpOf: (windowId) => jumps.get(windowId) ?? null,
    landed: (windowId, jump) => {
      if (jumps.get(windowId) === jump) {
        jumps.delete(windowId);
        told();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
