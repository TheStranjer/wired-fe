/**
 * A file size in the language in use (decision 19): `512 byte`, `1.5 MB` with
 * the unit and digits `Intl.NumberFormat` writes for the language. Sizes step
 * by 1024. Only the figure and unit; the words around it are catalog messages.
 */

/** The units above a byte, largest first, with the number of bytes in each. */
const STEPS = [
  { unit: 'gigabyte', size: 1024 ** 3 },
  { unit: 'megabyte', size: 1024 ** 2 },
  { unit: 'kilobyte', size: 1024 },
] as const;

/** {@link bytes} as a size in {@link locale}, with one decimal at most. */
export function formatBytes(locale: string, bytes: number): string {
  const step = STEPS.find((candidate) => bytes >= candidate.size);
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: step?.unit ?? 'byte',
    unitDisplay: 'narrow',
    maximumFractionDigits: 1,
  }).format(bytes / (step?.size ?? 1));
}
