/**
 * What a docked box's draft (./useBoxDraft) gives the composer form: its
 * fields, the changes, the restored note above the text, and the poll editor
 * when a restored draft holds a poll, so it is never sent unseen (WFE-465).
 */

import type { ComposerFormProps } from './ComposerForm';
import { RestoredNote } from './RestoredNote';
import type { BoxDraft } from './useBoxDraft';
import type { PollLimits } from '../api/schemas/pollLimits';

/** The form props of {@link box}; {@link pollLimits} are the posting instance's. */
export function boxFormProps(
  box: BoxDraft,
  pollLimits: PollLimits,
): Pick<ComposerFormProps, 'fields' | 'header' | 'onChange' | 'pollLimits'> {
  const { fields, restored, discard } = box;
  return {
    fields,
    header:
      restored === null ? null : (
        <RestoredNote mediaLost={restored.mediaLost} onDiscard={discard} />
      ),
    onChange: (patch) => {
      box.setFields({ ...fields, ...patch });
    },
    ...(fields.poll === undefined ? {} : { pollLimits }),
  };
}
