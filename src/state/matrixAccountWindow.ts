/**
 * The Matrix account screen's window (WFE-356, decision 13, docs/MATRIX.md):
 * `{ kind: 'matrixAccount', accountKey, target }`, one per request. The target
 * is the request as a query string (`action=org.matrix.session_view&device_id=X`),
 * so two different actions or devices are two windows and one request opened
 * twice is one. Built here in the pure state layer so the route that opens it
 * and the window that reads it share it without importing each other.
 */

import type { OpenAction } from './placement';
import type { MatrixAccountRequest } from '../lib/matrixAccountRoute';

/** The window-list transition that opens the account screen of {@link request} for {@link accountKey}. */
export function matrixAccountWindowOpen(
  accountKey: string,
  request: MatrixAccountRequest,
): OpenAction {
  const params = new URLSearchParams({ action: request.action });
  if (request.deviceId !== null) {
    params.set('device_id', request.deviceId);
  }
  return {
    type: 'open',
    ref: { kind: 'matrixAccount', accountKey, target: params.toString() },
    title: 'matrix account',
  };
}

/** The request a `matrixAccount` window's {@link target} holds; a missing target asks for nothing known. */
export function parseMatrixAccountTarget(target: string | null): MatrixAccountRequest {
  const params = new URLSearchParams(target ?? '');
  return { action: params.get('action') ?? '', deviceId: params.get('device_id') };
}
