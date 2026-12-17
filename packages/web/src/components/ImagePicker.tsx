import { useEffect, type ChangeEvent, type DragEvent, type ReactElement } from "react";
import { Icon } from "./Icon.js";

export function ImagePicker({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }): ReactElement {
  useEffect(() => {
    function paste(event: ClipboardEvent): void {
      const clipboardFiles = Array.from(event.clipboardData?.files ?? [])
        .filter((file) => file.type.startsWith("image/"));
      if (clipboardFiles.length > 0) {
        onChange([...files, ...clipboardFiles].slice(0, 12));
      }
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [files, onChange]);

  function select(event: ChangeEvent<HTMLInputElement>): void {
    const selected = Array.from(event.target.files ?? []).filter((file) => file.type.startsWith("image/"));
    onChange([...files, ...selected].slice(0, 12));
    event.target.value = "";
  }

  function drop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    const dropped = Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith("image/"));
    onChange([...files, ...dropped].slice(0, 12));
  }

  return (
    <div>
      <label className="dropzone" onDragOver={(event) => event.preventDefault()} onDrop={drop}>
        <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={select} />
        <Icon name="image" size={22} />
        <span>
          <strong>Click to add images</strong>, drag them here, or paste a screenshot
        </span>
        <span className="faint">PNG, JPG or WebP · up to 12 images</span>
      </label>
      {files.length > 0 && (
        <div className="chips">
          {files.map((file, index) => (
            <span className="chip" key={`${file.name}-${index}`}>
              <span>{file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onChange(files.filter((_, i) => i !== index))}>
                <Icon name="x" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
