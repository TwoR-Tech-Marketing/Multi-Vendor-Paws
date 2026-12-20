import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VendorScreenGuard } from "@/features/vendor/presentation/VendorScreenGuard";

const session = { profile: { vendorType: "store" as string | undefined }, sessionKind: "active", isActiveVendor: true };

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/features/vendor/presentation/PortalSessionContext", () => ({
  usePortalSession: () => session,
}));

function render(screen: "products" | "orders" | "coverage" | "branches" | "stays" | "stayUnits" | "stayCalendar") {
  return renderToStaticMarkup(
    <VendorScreenGuard screen={screen}>
      <p>store page</p>
    </VendorScreenGuard>,
  );
}

describe("VendorScreenGuard", () => {
  beforeEach(() => {
    session.profile.vendorType = "store";
    session.sessionKind = "active";
    session.isActiveVendor = true;
  });

  it("restricts hotel routes and preserves suspended checkout access", () => {
    for (const type of ["store", "clinic", "walker", "trainer", "other", "groomer", "doctor"]) {
      session.profile.vendorType = type;
      for (const key of ["stays", "stayUnits", "stayCalendar"] as const) {
        expect(render(key)).not.toContain("store page");
      }
    }
    session.profile.vendorType = "hotel";
    expect(render("stays")).toContain("store page");
    session.isActiveVendor = false;
    session.sessionKind = "pending";
    expect(render("branches")).not.toContain("store page");
    expect(render("stays")).not.toContain("store page");
    session.sessionKind = "suspended";
    expect(render("stays")).toContain("store page");
    expect(render("branches")).not.toContain("store page");
  });

  it("renders store pages for store vendors and vendors without a type", () => {
    for (const screen of ["products", "orders", "coverage"] as const) {
      expect(render(screen)).toContain("store page");
    }
    session.profile.vendorType = undefined;
    expect(render("products")).toContain("store page");
  });

  it.each(["clinic", "groomer", "doctor", "hotel"])(
    "shows the skeleton instead of store pages for %s",
    (type) => {
      session.profile.vendorType = type;
      for (const screen of ["products", "orders", "coverage"] as const) {
        const html = render(screen);
        expect(html).not.toContain("store page");
        expect(html).toContain('aria-busy="true"');
      }
    },
  );
});
