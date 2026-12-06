/**
 * What sits above a composer's text: the "Post as" picker for a plain draft,
 * or the dim excerpt of the post a bound composer answers (./ReplyingTo,
 * WFE-244), quotes (./QuotingPost, WFE-262) or edits (./EditingPost, WFE-268)
 * — those post as the account of the line they came from, so they have no
 * picker. A reply also shows who it goes to (./ComposerRecipients, WFE-478).
 */

import type { JSX } from 'react';

import { ComposerRecipients } from './ComposerRecipients';
import { EditingPost } from './EditingPost';
import { PostAs } from './PostAs';
import { QuotingPost } from './QuotingPost';
import { ReplyingTo } from './ReplyingTo';
import type { StoredAccount } from '../../accounts/accountStore';
import type { ComposerFields } from '../../state/draft';

/** What the header needs: the draft's bindings and the picker's inputs. */
type ComposerHeaderProps = {
  readonly windowId: string;
  readonly fields: ComposerFields;
  readonly accounts: readonly StoredAccount[];
  readonly accountKey: string | null;
  readonly onPick: (accountKey: string) => void;
};

/** The picker, the replied-to excerpt or the quoted excerpt, whichever the draft calls for. */
export function ComposerHeader(props: ComposerHeaderProps): JSX.Element {
  const { fields } = props;
  if (fields.inReplyTo !== undefined) {
    return (
      <>
        <ReplyingTo status={fields.inReplyTo.status} />
        <ComposerRecipients
          accountKey={props.accountKey}
          fields={fields}
          windowId={props.windowId}
        />
      </>
    );
  }
  if (fields.quoteOf !== undefined) {
    return <QuotingPost status={fields.quoteOf.status} />;
  }
  if (fields.editing !== undefined) {
    return <EditingPost status={fields.editing.status} />;
  }
  return <PostAs accounts={props.accounts} onPick={props.onPick} value={props.accountKey} />;
}
