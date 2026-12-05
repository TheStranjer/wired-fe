/**
 * Naming the post a question points at (decision 22): fetched once, for its
 * author and time.
 */
import { type RefreshDeps, withFreshToken } from './refreshSession';
import { getStatus } from '../api/endpoints/statusRead';

/** Whose post it is and when it was made. */
export type PlacePost = { readonly author: string; readonly at: Date };

/** The author and time of the account's post `id`; null when it cannot be fetched. */
export async function namePost(
  refresh: RefreshDeps,
  accountKey: string,
  id: string,
): Promise<PlacePost | null> {
  const answer = await withFreshToken(
    refresh,
    accountKey,
    async (session) => await getStatus(session, id),
  );
  if (!answer.ok) {
    return null;
  }
  const { account, created_at: createdAt } = answer.value;
  return { author: account.acct, at: new Date(createdAt) };
}
