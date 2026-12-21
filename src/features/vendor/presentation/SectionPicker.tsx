import { PortalSelect } from "@/components/ui/select/PortalSelect";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { VENDOR_TYPES, isKnownVendorType } from "../domain/vendor-type-config";
import { sectionHref } from "../domain/section-route";
import type { TypeSession } from "../domain/type-session";

export function SectionPicker({ types, selected }: { types: TypeSession; selected: string }) {
  const { sections, vendorTypes } = useStrings();
  const options = VENDOR_TYPES.filter(
    (t) => types.typeStatus[t]?.effective === "approved" || (t === selected && !!types.typeStatus[t]),
  ).map((t) => ({ value: t, label: vendorTypes[t].label }));
  return (
    <PortalSelect
      ariaLabel={sections.title}
      options={options}
      value={selected}
      onChange={(type) => {
        if (isKnownVendorType(type)) window.location.assign(sectionHref(type));
      }}
    />
  );
}
