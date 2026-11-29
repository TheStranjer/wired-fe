/**
 * Tests for the host of the Matrix link opener (WFE-387): a view asking the
 * opener it is lent opens the link through the app's state, and with no
 * account that has Matrix is told it was not opened.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { MatrixLinkHost } from './MatrixLinkHost';
import { initialAppState } from '../state/appState';
import { AppStateProvider } from '../state/StateContext';
import { useMatrixLinkOpener } from '../views/MatrixLinkContext';

/** A button that offers one Matrix link to the opener and prints whether the app opened it. */
function Offer(): JSX.Element {
  const open = useMatrixLinkOpener();
  const [answer, setAnswer] = useState('waiting');
  return (
    <>
      <button
        onClick={() => {
          const click = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false };
          setAnswer(
            open({ kind: 'user', id: '@lain:a.example', via: [] }, click) ? 'opened' : 'left',
          );
        }}
        type="button"
      >
        offer
      </button>
      <output>{`answer: ${answer}`}</output>
    </>
  );
}

describe(MatrixLinkHost, () => {
  it('lends an opener that leaves the link to the browser when nobody has Matrix', () => {
    render(
      <AppStateProvider initial={initialAppState()}>
        <MatrixLinkHost>
          <Offer />
        </MatrixLinkHost>
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'offer' }));

    expect(screen.getByText('answer: left')).toBeInTheDocument();
  });
});
