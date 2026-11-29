/**
 * Tests for MatrixLineText: the sanitized HTML body when a line has one, the
 * plain text when it does not, and nothing hostile either way.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatrixLineText } from './MatrixLineText';

describe(MatrixLineText, () => {
  it('renders the plain text when the line has no HTML', () => {
    render(<MatrixLineText line={{ text: '<b>not markup</b>', unsafeHtml: null }} />);

    expect(screen.getByText('<b>not markup</b>')).toBeInTheDocument();
  });

  it('renders the sanitized HTML when the line has some', () => {
    const { container } = render(
      <MatrixLineText line={{ text: 'plain', unsafeHtml: '<b>bold</b><script>x</script>' }} />,
    );

    expect(container.querySelector('b')).toHaveTextContent('bold');
    expect(container.querySelector('script')).toBeNull();
    expect(screen.queryByText('plain')).toBeNull();
  });
});
