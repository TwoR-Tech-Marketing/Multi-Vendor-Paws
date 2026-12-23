import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { typeSessionSchema } from "../domain/type-session";
import { firstSectionPage } from "../domain/section-route";
import { Routes } from "@/constants/routes";
import { SectionPicker } from "./SectionPicker";

vi.mock("@/shared/preferences/PreferencesContext", () => ({ useStrings: () => getStrings("en") }));
vi.mock("@/components/ui/select/PortalSelect", () => ({
  PortalSelect: ({ options }: { options: unknown[] }) => JSON.stringify(options),
}));

it("offers all non-banned services with their current state", () => {
  const row = { ready: false, reason: null, expiresAt: null, actions: [] };
  const types = typeSessionSchema.parse({
    primaryType: "store", accountStatus: "active", typeRevision: 1,
    typeStatus: {
      store: { ...row, status: "approved", effective: "approved" },
      clinic: { ...row, status: "pending", effective: "pending" },
      hotel: { ...row, status: "rejected", effective: "rejected" },
      doctor: { ...row, status: "suspended", effective: "hidden" },
      walker: { ...row, status: "suspended", effective: "banned" },
    },
  });
  const html = renderToStaticMarkup(<SectionPicker selected="store" types={types} />);
  const { sections, vendorTypes } = getStrings("en");
  for (const label of Object.values(sections.picker)) expect(html).toContain(label);
  expect(html).toContain(vendorTypes.store.label);
  expect(html).not.toContain(vendorTypes.walker.label);
  expect(firstSectionPage(types, "clinic")).toBe(Routes.vendor.dashboard);
  expect(firstSectionPage(types, "walker")).toBeUndefined();
});
