/**
 * The status lines of a key restore (WFE-398), translated at the moment they
 * are made: the progress while keys come in, the final count, and the one line
 * a failed restore says.
 */
import { t } from '../../i18n/translate';
import type { LineLevel } from '../../state/buffer';

/** What a restore has to say. */
export type RestoreNote =
  | { readonly kind: 'progress'; readonly done: number; readonly total: number }
  | { readonly kind: 'done'; readonly imported: number; readonly failed: number }
  | { readonly kind: 'failed' };

/** A client line: how loud it is and what it says. */
type RestoreLine = { readonly level: LineLevel; readonly text: string };

/** The line {@link note} earns for the account {@link handle}. */
export function restoreLine(note: RestoreNote, handle: string): RestoreLine {
  switch (note.kind) {
    case 'progress':
      return {
        level: 'info',
        text: t('matrix.restore_progress', { done: note.done, total: note.total }),
      };
    case 'done':
      return {
        level: note.failed > 0 ? 'warn' : 'info',
        text:
          note.failed > 0
            ? t('matrix.restore_done_failed', { count: note.imported, failed: note.failed, handle })
            : t('matrix.restore_done', { count: note.imported, handle }),
      };
    case 'failed':
      return { level: 'warn', text: t('matrix.restore_failed', { handle }) };
  }
}
