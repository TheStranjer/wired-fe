/**
 * What the filters window tests share (WFE-457): the state with lain's filters
 * window open, drawing it beside what the filter cache holds, and the presses.
 * The window's component is handed in, since this layer may not import it.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType, JSX } from 'react';

import { FILTER_ACCOUNT, filterDesk } from './filterDesk';
import { serveFilters } from './filterServer';
import type { FilterV1 } from '../api/schemas/filter';
import { filtersWindowOpen } from '../state/filtersWindow';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { windowId } from '../windows/model';

const OPEN = filtersWindowOpen(FILTER_ACCOUNT);

/** The state with the filters window open and active. */
export const FILTERS_OPENED = appReducer(filterDesk(), { type: 'windows', action: OPEN });

/** The window component under test. */
type View = ComponentType<{ readonly windowId: string }>;

/** The phrases the filter cache holds: what other windows match against. */
function Cache(): JSX.Element {
  const filters = useAppState().filters.get(FILTER_ACCOUNT.key) ?? [];
  return <output aria-label="cache">{filters.map((one) => one.phrase).join(',')}</output>;
}

/** Draw {@link Component} as window {@link id}; the filters window by default. */
export function drawFilters(Component: View, id: string = windowId(OPEN.ref)): void {
  render(
    <AppStateProvider initial={FILTERS_OPENED}>
      <Component windowId={id} />
      <Cache />
    </AppStateProvider>,
  );
}

/** The window over {@link filters}, once its rows are in. */
export async function showFilters(
  Component: View,
  filters: readonly FilterV1[],
): Promise<ReturnType<typeof serveFilters>> {
  const instance = serveFilters(FILTER_ACCOUNT.origin, filters);
  drawFilters(Component);
  await screen.findByText(filters[0]?.phrase ?? '', { selector: 'strong' });
  return instance;
}

/** Click the button called {@link name}. */
export function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}
