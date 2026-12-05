/**
 * An image file input with a small preview: the picture the server has, or the
 * picked file through an object URL that lives as long as its preview does.
 */

import { useCallback, useId } from 'react';
import type { JSX } from 'react';

import styles from './EditProfile.module.css';

/** What the picker shows and reports. */
export type ImagePickerProps = {
  readonly label: string;
  readonly previewLabel: string;
  /** The picture the server has now. */
  readonly current: string;
  readonly file: File | null;
  readonly onPick: (file: File | null) => void;
};

/** The preview of a picked file; its object URL is revoked when it goes. */
function PickedPreview(props: { readonly file: File; readonly label: string }): JSX.Element {
  const { file, label } = props;
  const show = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      image.setAttribute('src', url);
      return () => {
        URL.revokeObjectURL(url);
      };
    },
    [file],
  );
  return <img alt={label} className={styles['preview']} ref={show} />;
}

/** The labelled file input and the preview beside it. */
export function ImagePicker(props: ImagePickerProps): JSX.Element {
  const { label, previewLabel, current, file, onPick } = props;
  const id = useId();
  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <div className={styles['row']}>
        {file === null ? (
          <img
            alt={previewLabel}
            className={styles['preview']}
            referrerPolicy="no-referrer"
            src={current}
          />
        ) : (
          <PickedPreview file={file} label={previewLabel} />
        )}
        <input
          accept="image/*"
          id={id}
          onChange={(event) => {
            onPick(event.target.files?.[0] ?? null);
          }}
          type="file"
        />
      </div>
    </div>
  );
}
