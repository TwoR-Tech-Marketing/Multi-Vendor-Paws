import { useState, type ComponentProps } from "react";
import { PortalSelect } from "@/components/ui/select/PortalSelect";
import s from "@/features/branches/presentation/branches.module.css";

export function Field({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return <label className={s.field}>
    <span className={s.label}>{label}</span>
    <input className={s.input} {...props} />
  </label>;
}

export function Choice({ name, label, labels, initial }: {
  name: string; label: string; labels: Record<string, string>; initial?: string;
}) {
  const [value, setValue] = useState(initial ?? Object.keys(labels)[0]);
  return <div className={s.field}>
    <span className={s.label}>{label}</span>
    <input type="hidden" name={name} value={value} />
    <PortalSelect value={value} ariaLabel={label} onChange={setValue}
      options={Object.entries(labels).map(([value, label]) => ({ value, label }))} />
  </div>;
}

export function Checks<T extends string>({ label, name, options, selected, labels }: {
  label: string; name: string; options: readonly T[]; selected?: T[] | null; labels: Record<T, string>;
}) {
  return <div role="group" aria-label={label} className={s.field}>
    <span className={s.label}>{label}</span>
    <div className={s.actions}>
      {options.map(value => <label key={value} className={s.checkboxRow}>
        <input type="checkbox" name={name} value={value} defaultChecked={selected?.includes(value)} />
        {labels[value]}
      </label>)}
    </div>
  </div>;
}
