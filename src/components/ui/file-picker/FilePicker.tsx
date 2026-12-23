"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import styles from "./FilePicker.module.css";

type Props = {
  label: string;
  accept?: string;
  name?: string;
  multiple?: boolean;
  disabled?: boolean;
  existing?: boolean | string;
  invalid?: boolean;
  describedBy?: string;
  onPick?: (file: File | null) => void;
};

type Selection = { file: File; url?: string };

function Preview({ file, url }: Selection) {
  return <span className={styles.preview}>
    {url ? <Image src={url} alt="" width={64} height={64} unoptimized /> :
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" fill="none">
        <path d="M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h6" />
      </svg>}
    <bdi>{file.name}</bdi>
    <bdi>{new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "unit", unit: "kilobyte" }).format(Math.ceil(file.size / 1024))}</bdi>
  </span>;
}

export function FilePicker({ label, accept, name, multiple, disabled, existing, invalid, describedBy, onPick }: Props) {
  const t = useStrings().filePicker;
  const choose = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [files, setFiles] = useState<Selection[]>([]);
  useEffect(() => () => {
    for (const { url } of files) if (url) URL.revokeObjectURL(url);
  }, [files]);
  const change = files.length > 0 || !!existing;

  function select(next: File[]) {
    setFiles(next.map(file => ({
      file,
      url: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
    })));
    onPick?.(next[0] ?? null);
  }

  return <div className={styles.box} role="group" aria-label={label} data-invalid={invalid}
    onDragOver={event => event.preventDefault()}
    onDrop={event => {
      event.preventDefault();
      if (disabled || !input.current || !event.dataTransfer.files.length) return;
      const next = Array.from(event.dataTransfer.files).slice(0, multiple ? undefined : 1);
      if (name) {
        const transfer = new DataTransfer();
        next.forEach(file => transfer.items.add(file));
        input.current.files = transfer.files;
      }
      select(next);
    }}>
    <span>{label}</span>
    <input hidden ref={input} type="file" name={name} accept={accept} multiple={multiple}
      disabled={disabled} aria-invalid={invalid} aria-label={label} onChange={event => {
        const next = Array.from(event.currentTarget.files ?? []);
        if (next.length) select(next);
        if (!name) event.currentTarget.value = "";
      }} />
    <div role="status" id={id}>
      {invalid && <span>{t.invalid}</span>}
      {files.map((file, index) => <Preview key={index} {...file} />)}
      {!files.length && existing && (typeof existing === "string"
        ? <Image src={existing} alt={t.existing} width={64} height={64} unoptimized />
        : t.existing)}
    </div>
    <button ref={choose} className={styles.action} type="button" disabled={disabled}
      aria-describedby={[id, describedBy].filter(Boolean).join(" ")}
      aria-label={label + " " + (change ? t.change : t.choose)}
      onClick={() => input.current?.click()}>{change ? t.change : t.choose}</button>
    {!!files.length && <button className={styles.action} type="button" disabled={disabled} aria-label={t.remove + " " + label}
      onClick={() => {
        if (input.current) input.current.value = "";
        select([]);
        choose.current?.focus();
      }}>{t.remove}</button>}
  </div>;
}
