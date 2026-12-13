/** Tests for the Connected reason line: it shows the text it is given. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReasonLine } from './ReasonLine';

describe(ReasonLine, () => {
  it('renders its text', () => {
    render(<ReasonLine text="> you follow them" />);

    expect(screen.getByText('> you follow them')).toBeInTheDocument();
  });
});
