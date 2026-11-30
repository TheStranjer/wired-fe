/**
 * The two ways the recovery key leaves the window (WFE-392): onto the
 * clipboard, and into a `.txt` file the browser downloads from a blob. The
 * key goes nowhere else and is never logged.
 */

/** The name of the downloaded file. */
const FILE_NAME = 'recovery-key.txt';

/** Puts {@link recoveryKey} on the clipboard; false when the browser refuses. */
export async function copyKey(recoveryKey: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(recoveryKey);
    return true;
  } catch {
    return false;
  }
}

/** Has the browser download {@link recoveryKey} as a text file. */
export function downloadKey(recoveryKey: string): void {
  const url = URL.createObjectURL(new Blob([`${recoveryKey}\n`], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}
