/**
 * The open list of a {@link MenuButton}: a `role="menu"` of buttons, one per
 * item, with the focused item the only one in the tab order. It opens above its
 * button when there is no room under it (./useFlipAbove). Focus follows
 * `active`; the keys and the open state belong to the button that renders it.
 */
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';

import { Glyph } from './Glyph';
import styles from './MenuButton.module.css';
import { onMenuKey } from './menuKeys';
import type { MenuControls } from './menuKeys';
import type { MenuItem } from './menuNav';
import { useFlipAbove } from './useFlipAbove';

/** What the list shows and reports. */
export type MenuListProps = {
  /** Accessible name of the menu. */
  readonly label: string;
  /** Element id the button's `aria-controls` points at. */
  readonly id: string;
  /** The rows, and what keys and clicks on them ask for. */
  readonly controls: MenuControls;
  /** The focused row, -1 when none can be. */
  readonly active: number;
};

/** The marker drawn before a checkbox row: ticked or not. */
function Mark(props: { readonly checked: boolean | undefined }): JSX.Element | null {
  if (props.checked === undefined) {
    return null;
  }
  return <span aria-hidden="true">{props.checked ? '[x] ' : '[ ] '}</span>;
}

/** The row's decorative icon, pixel or text, when it has one. */
function RowIcon({ item }: { readonly item: MenuItem }): JSX.Element | null {
  if (item.glyph === undefined && item.glyphName === undefined) {
    return null;
  }
  return (
    <span aria-hidden="true" className={styles['icon']}>
      {item.glyphName === undefined ? item.glyph : <Glyph name={item.glyphName} />}
    </span>
  );
}

/** The classes of one row: set apart by a rule, laid out beside its icon, or both. */
function rowClass(item: MenuItem): string {
  const hasIcon = item.glyph !== undefined || item.glyphName !== undefined;
  return [
    styles['item'],
    item.separated === true ? styles['apart'] : undefined,
    hasIcon ? styles['iconRow'] : undefined,
  ]
    .filter((name) => name !== undefined)
    .join(' ');
}

/** One row: a `menuitem` (or `menuitemcheckbox`) button, in the tab order while focused. */
function MenuRow(props: {
  readonly item: MenuItem;
  readonly focused: boolean;
  readonly select: (id: string) => void;
}): JSX.Element {
  const { item, focused, select } = props;
  return (
    <button
      aria-checked={item.checked}
      aria-label={item.name}
      className={rowClass(item)}
      disabled={item.disabled === true}
      onClick={() => {
        select(item.id);
      }}
      role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
      tabIndex={focused ? 0 : -1}
      type="button"
    >
      <Mark checked={item.checked} />
      <RowIcon item={item} />
      {item.label}
    </button>
  );
}

/** The menu: one `menuitem` (or `menuitemcheckbox`) button per item. */
export function MenuList(props: MenuListProps): JSX.Element {
  const { controls, active } = props;
  const menuRef = useRef<HTMLDivElement | null>(null);
  useFlipAbove(menuRef);

  useEffect(() => {
    const row = menuRef.current?.children.item(active) ?? menuRef.current;
    if (row instanceof HTMLElement) {
      row.focus();
    }
  }, [active]);

  return (
    <div
      aria-label={props.label}
      className={styles['menu']}
      id={props.id}
      onKeyDown={(event) => {
        onMenuKey(event, controls, active);
      }}
      ref={menuRef}
      role="menu"
      tabIndex={-1}
    >
      {controls.items.map((item, index) => (
        <MenuRow focused={index === active} item={item} key={item.id} select={controls.select} />
      ))}
    </div>
  );
}
