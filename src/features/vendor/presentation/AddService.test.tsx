// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Routes } from "@/constants/routes";
import { typeOptionsSchema } from "@/features/auth/domain/type-application";
import { useServiceLink } from "@/features/vendor/presentation/useServiceLink";
import { getStrings } from "@/shared/i18n/get-strings";
import { sectionPayload } from "../application/section-scope";
import { readAddService, type AddServiceOffer } from "../domain/add-service";
import { AddServiceCard } from "./AddServiceCard";
import { AddServicePanel } from "./AddServicePanel";
import { ServiceSetupScope } from "./ServiceSetupScope";

const mocks = vi.hoisted(() => ({
  session: {} as Record<string, unknown>,
  query: "",
  readOptions: vi.fn(),
  applyForTypes: vi.fn(),
  listEvidence: vi.fn(),
  sendOwnerVerification: vi.fn(),
  ownerIsVerified: vi.fn(),
  uploadSignupLogo: vi.fn(),
  refresh: vi.fn(),
}));
let locale: "en" | "ar" = "en";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(locale),
  usePreferences: () => ({ locale, dir: locale === "ar" ? "rtl" : "ltr", strings: getStrings(locale) }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock("./PortalSessionContext", async () => {
  const { createContext, useContext } = await import("react");
  const Context = createContext<unknown>(null);
  return {
    usePortalSession: () => useContext(Context) ?? mocks.session,
    PortalSessionOverride: ({ value, children }: { value: unknown; children: React.ReactNode }) => (
      <Context.Provider value={value}>{children}</Context.Provider>
    ),
  };
});
vi.mock("@/features/auth/application/type-application", () => mocks);
vi.mock("@/features/auth/application/vendor-signup", () => ({
  loadSignupGovernorates: async () => [],
}));

const approved = {
  status: "approved",
  effective: "approved",
  reason: null,
  expiresAt: null,
  ready: true,
  actions: ["setup", "history", "operate"],
};
const pending = { ...approved, status: "pending", effective: "pending", ready: false, actions: ["onboarding"] };
const rejected = {
  ...pending,
  status: "rejected",
  effective: "rejected",
  reason: "The licence is not readable",
  actions: ["reapply"],
};
function offer(patch: object = {}, rows: object = {}): AddServiceOffer {
  const value = readAddService(
    {
      available: true,
      reason: null,
      accountStatus: "active",
      primaryType: "store",
      typeRevision: 2,
      typeStatus: { store: approved, ...rows },
      ...patch,
    },
    "active",
    "store",
  );
  if (!value) throw new Error("The offer of this test is not valid.");
  return value;
}
const underReview = (type: string) =>
  offer({ available: false, reason: "pending_application" }, { [type]: pending });
const base = { fields: ["storeName", "storeDescription", "providerProfile"], providerFields: [], documents: [] };
const options = typeOptionsSchema.parse({
  multiTypeAvailable: true,
  signupTypes: ["store", "clinic", "trainer"],
  categories: [],
  requirementsByType: { store: base, clinic: base, trainer: base },
});

let root: Root;
const find = <E extends HTMLElement>(key: string) => document.querySelector<E>(key)!;
const text = () => document.body.textContent ?? "";
const render = (node: React.ReactNode) => act(async () => root.render(node));
const button = (label: string) =>
  act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click());
function open(addService?: AddServiceOffer, more: object = {}) {
  mocks.session = {
    user: { uid: "owner", email: "owner@example.test" },
    profile: { vendorType: "store", storeName: "Paws" },
    sessionKind: "active",
    isActiveVendor: true,
    refreshStoreBranding: mocks.refresh,
    addService,
    ...more,
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLElement.prototype.scrollIntoView = vi.fn();
  locale = "en";
  mocks.query = "";
  for (const mock of Object.values(mocks)) if (vi.isMockFunction(mock)) mock.mockReset();
  mocks.readOptions.mockResolvedValue(options);
  mocks.listEvidence.mockResolvedValue([]);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("dashboard card", () => {
  it("shows nothing without an offer", async () => {
    open();
    await render(<><AddServiceCard /><AddServicePanel /></>);
    expect(text()).toBe("");
  });

  it.each(["en", "ar"] as const)("tells where the vendor stands (%s)", async (language) => {
    locale = language;
    const { sections: t, vendorTypes } = getStrings(language);
    const clinic = (copy: string) => copy.replace("{service}", vendorTypes.clinic.label);
    const views = [
      [offer(), t.add, t.addText],
      [offer({ available: false, reason: "verify_email" }), t.add, t.addText],
      [underReview("clinic"), clinic(t.pendingTitle), t.pendingText],
      [offer({}, { clinic: rejected }), clinic(t.rejectedTitle), t.rejectedText],
    ] as const;
    for (const [value, title, copy] of views) {
      open(value);
      await render(<AddServiceCard />);
      expect(text()).toContain(title);
      expect(text()).toContain(copy);
      expect(text()).not.toContain("{service}");
      expect(find("a").getAttribute("href")).toBe(Routes.vendor.services);
    }
  });
});

describe("services on the profile page", () => {
  it("offers only services the vendor does not have", async () => {
    open(offer());
    await render(<AddServicePanel />);
    await button(getStrings("en").sections.add);
    expect([...document.querySelectorAll<HTMLInputElement>("[name=type]")].map((i) => i.value)).toEqual([
      "clinic",
      "trainer",
    ]);
  });

  it("sends the application with the revision of the offer and shows the new state", async () => {
    open(offer());
    await render(<AddServicePanel />);
    await button(getStrings("en").sections.add);
    await act(async () => find("[value=trainer]").click());
    find<HTMLInputElement>('[name="trainer.storeName"]').value = "Calm dogs";
    find<HTMLInputElement>('[name="trainer.storeDescription"]').value = "Training at home";
    await button(getStrings("en").sections.submit);
    expect(mocks.applyForTypes).toHaveBeenCalledWith(
      {
        schemaVersion: 2,
        requestId: expect.any(String),
        type: "trainer",
        expectedRevision: 2,
        profile: { storeName: "Calm dogs", storeDescription: "Training at home", providerProfile: {} },
      },
      false,
    );
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  async function applyAgain(failure: Error) {
    mocks.applyForTypes.mockRejectedValueOnce(failure);
    open(offer({}, { clinic: rejected }));
    await render(<AddServicePanel />);
    await button(getStrings("en").sections.add);
    await act(async () => find("[value=clinic]").click());
    find<HTMLInputElement>('[name="clinic.storeName"]').value = "Happy clinic";
    find<HTMLInputElement>('[name="clinic.storeDescription"]').value = "Care";
    await button(getStrings("en").sections.reapply);
  }

  it("shows the reason of a refusal and applies again", async () => {
    const t = getStrings("en").sections.errors;
    await applyAgain(new Error("stale_revision"));
    expect(text()).toContain("The licence is not readable");
    expect(mocks.applyForTypes.mock.calls[0][1]).toBe(true);
    expect(find("[role=alert]").textContent).toContain(t.changed);
    // The latest revision is read, and the typed details stay.
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(find<HTMLInputElement>('[name="clinic.storeName"]').value).toBe("Happy clinic");
  });

  it("offers the confirmation email when the server asks for it", async () => {
    const t = getStrings("en").sections;
    await applyAgain(new Error("verified_owner_required"));
    expect(find("[role=alert]").textContent).toContain(t.errors.verifyFirst);
    await button(t.verifySend);
    expect(mocks.sendOwnerVerification).toHaveBeenCalledWith("en", true);
  });

  it("asks to verify the email before the form", async () => {
    const t = getStrings("en").sections;
    open(offer({ available: false, reason: "verify_email" }));
    await render(<AddServicePanel />);
    expect(text()).toContain(t.verifyTitle);
    expect(text()).toContain("owner@example.test");
    expect(mocks.readOptions).not.toHaveBeenCalled();
    await button(t.verifySend);
    expect(mocks.sendOwnerVerification).toHaveBeenCalledWith("en", true);
    mocks.ownerIsVerified.mockResolvedValue(true);
    await button(t.verified);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["clinic", true],
    ["trainer", false],
  ] as const)("shows the documents and, when needed, the branch setup of %s", async (type, setup) => {
    mocks.listEvidence.mockResolvedValue([
      { id: "licence", nameEn: "Licence", nameAr: "ترخيص", required: true, version: 1 },
    ]);
    open(underReview(type));
    await render(<AddServicePanel />);
    expect(mocks.listEvidence).toHaveBeenCalledWith(type);
    expect(text()).toContain("Licence");
    expect(mocks.readOptions).not.toHaveBeenCalled();
    const link = document.querySelector(`a[href="${Routes.vendor.branches}?serviceType=${type}"]`);
    expect(!!link).toBe(setup);
  });

  it("leads a vendor who already has several services to the overview", async () => {
    const types = { primaryType: "store", accountStatus: "active", typeRevision: 1, typeStatus: {} };
    open(undefined, { types, intake: true });
    await render(<AddServicePanel />);
    expect(find("a").getAttribute("href")).toBe(Routes.vendor.dashboard);
    open(undefined, { types, intake: false });
    await render(<AddServicePanel />);
    expect(text()).toBe("");
  });
});

describe("branch setup before approval", () => {
  function Page() {
    const link = useServiceLink();
    return <a href={link("/branches/b1")}>branch</a>;
  }
  const page = () =>
    render(
      <ServiceSetupScope>
        <Page />
      </ServiceSetupScope>,
    );
  const payload = () => sectionPayload("vendor_branches-listVendorBranches", {});

  it("opens the branches of the service under review and closes them again", async () => {
    mocks.query = "serviceType=clinic";
    open(underReview("clinic"));
    await page();
    expect(text()).toContain(
      getStrings("en").sections.settingUp.replace("{service}", getStrings("en").vendorTypes.clinic.label),
    );
    expect(payload()).toEqual({ schemaVersion: 2, serviceType: "clinic" });
    expect([...document.querySelectorAll("a")].at(-1)!.getAttribute("href")).toBe(
      "/branches/b1?serviceType=clinic",
    );
    await render(null);
    expect(payload()).toEqual({});
  });

  it.each([
    ["no service in the address", "", underReview("clinic")],
    ["the vendor's own service", "serviceType=store", underReview("clinic")],
    ["another service", "serviceType=groomer", underReview("clinic")],
    ["a service without branches", "serviceType=trainer", underReview("trainer")],
    ["no offer", "serviceType=clinic", undefined],
  ])("keeps the normal pages for %s", async (_name, query, value) => {
    mocks.query = query;
    open(value);
    await page();
    expect(text()).toBe("branch");
    expect(find("a").getAttribute("href")).toBe("/branches/b1");
    expect(payload()).toEqual({});
  });
});
