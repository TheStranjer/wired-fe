/**
 * The seam between a post's handlers and the window that learns from them
 * (decision 28): a connected window of a learning account provides the way to
 * report an open. It lives here, not with the window, because src/views never
 * imports a feature. Without a provider nothing is reported.
 */

import { createContext } from 'react';

import type { OpenKind } from '../state/impressionTracker';

/** Told that the reader opened {@link kind} from post `statusId`. */
export type ReportOpen = (statusId: string, kind: OpenKind) => void;

/** The window's report of opens; null where opens are not learnt from. */
export const ImpressionContext = createContext<ReportOpen | null>(null);
