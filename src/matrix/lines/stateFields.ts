/** Small readers of state event content, shared by the state line handlers. */
import type { StateContent } from './stateTypes';

/** The text of `key` in `content`, or undefined when it is missing, not text or empty. */
export function textField(content: StateContent, key: string): string | undefined {
  const value = content[key];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** The list of texts at `key`, without whatever is not text. */
export function textList(content: StateContent, key: string): readonly string[] {
  const value = content[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
