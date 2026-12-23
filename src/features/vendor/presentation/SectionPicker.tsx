import { PortalSelect } from "@/components/ui/select/PortalSelect";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { VENDOR_TYPES, isKnownVendorType } from "../domain/vendor-type-config";
import { firstSectionPage, sectionHref } from "../domain/section-route";
import type { TypeSession } from "../domain/type-session";

export function SectionPicker({ types, selected }: { types: TypeSession; selected: string }) {
  const { sections, vendorTypes } = useStrings();
  const options = VENDOR_TYPES.flatMap((value) => {
    const row = types.typeStatus[value];
    if (!row || !firstSectionPage(types, value)) return [];
    const state = row.status === "approved" ? undefined : sections.picker[row.status];
    return [{ value, label: vendorTypes[value].label, state }];
  });
  return (
    <PortalSelect
      ariaLabel={sections.title}
      options={options}
      value={selected}
      onChange={(type) => {
        if (!isKnownVendorType(type)) return;
        const path = firstSectionPage(types, type);
        if (path) window.location.assign(sectionHref(type, path));
      }}
    />
  );
}
