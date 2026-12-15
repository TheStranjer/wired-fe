/**
 * The box asking how far an account opts in to Connected: three radios with
 * `connected` chosen, the line that follows the choice, what `Save`, `Later`
 * and Escape report, and how a save under way and a refused one show.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConsentDialog, type ConsentDialogProps } from './ConsentDialog';

/** Renders the box with {@link props} over the defaults, answering with the spies. */
function mount(props: Partial<ConsentDialogProps> = {}) {
  const onSave = vi.fn<ConsentDialogProps['onSave']>();
  const onLater = vi.fn<() => void>();
  render(
    <ConsentDialog
      error={null}
      handle="@lain"
      onLater={onLater}
      onSave={onSave}
      saving={false}
      {...props}
    />,
  );
  return { onSave, onLater };
}

describe(ConsentDialog, () => {
  it('offers three levels with connected chosen and focused', () => {
    mount();

    expect(screen.getByRole('group', { name: 'Connected for @lain' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Connected' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Connected' })).toHaveFocus();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('explains the chosen level and saves it', () => {
    const { onSave } = mount();

    fireEvent.click(screen.getByRole('radio', { name: 'Connected and learning' }));

    expect(
      screen.getByRole('dialog', { name: 'How should Connected work for you?' }),
    ).toHaveAccessibleDescription(/Kept 30 days and deleted when you switch away\./u);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledExactlyOnceWith('learning');
  });

  it('asks for later from the button and from Escape', () => {
    const { onSave, onLater } = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onLater).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('disables Save while saving', () => {
    mount({ saving: true });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('shows why a save failed as an alert', () => {
    mount({ error: "Couldn't save your choice: nope" });

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save your choice: nope");
  });
});
