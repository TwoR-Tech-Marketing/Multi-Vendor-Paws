// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Routes } from "@/constants/routes";
import { getStrings } from "@/shared/i18n/get-strings";
import { typeOptionsSchema } from "../domain/type-application";
import { VerifiedRegistration } from "./VerifiedRegistration";

const api = vi.hoisted(() => ({
  readOptions: vi.fn(),
  unfinishedOwner: vi.fn(),
  verifyOwner: vi.fn(),
  sendOwnerVerification: vi.fn(),
  ownerIsVerified: vi.fn(),
  applyForTypes: vi.fn(),
  uploadSignupLogo: vi.fn(),
  leaveOwnerAccount: vi.fn(async () => undefined),
}));
let locale: "en" | "ar" = "en";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  PreferencesProvider: ({ children }: { children: React.ReactNode }) => children,
  useStrings: () => getStrings(locale),
  usePreferences: () => ({ locale, dir: locale === "ar" ? "rtl" : "ltr", strings: getStrings(locale) }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("../application/type-application", () => api);
vi.mock("../application/vendor-signup", () => ({
  loadSignupOptions: async () => null,
  loadSignupGovernorates: async () => [
    { id: "cairo", nameEn: "Cairo", nameAr: "القاهرة" },
    { id: "giza", nameEn: "Giza", nameAr: "الجيزة" },
  ],
}));
// The address search and the map need the network, so a stand-in picks a place.
vi.mock("./BusinessAddress", () => ({
  BusinessAddress: ({ change, error }: { change: (a: string, l?: object) => void; error?: string }) => (
    <div>
      <button type="button" id="pick" onClick={() => change("Nile St, Cairo", place)} />
      <button type="button" id="type" onClick={() => change("Somewhere")} />
      <span id="address-error">{error}</span>
    </div>
  ),
}));
vi.mock("@/features/coverage/presentation/CoverageEditor", () => ({
  CoverageEditor: ({ change, items }: { change: (patch: object) => void; items: unknown[] }) => (
    <button
      type="button"
      id="cover"
      data-count={items.length}
      onClick={() => change({ mode: "governorates", governorateIds: ["cairo"] })}
    />
  ),
}));

const place = { lat: 30, lng: 31, placeId: "pl", formattedAddress: "Nile St, Cairo" };
const base = {
  fields: ["storeName", "storeDescription", "providerProfile"],
  providerFields: [],
  documents: [],
};
const options = typeOptionsSchema.parse({
  multiTypeAvailable: true,
  signupTypes: ["store", "clinic", "doctor"],
  categories: [],
  requirementsByType: {
    store: { ...base, fields: [...base.fields, "deliveryCoverage"] },
    clinic: {
      ...base,
      documents: [{ id: "licence", nameEn: "Clinic licence", nameAr: "ترخيص العيادة", required: true, version: 1 }],
    },
    doctor: { ...base, providerFields: ["specialty"] },
  },
});

let root: Root;
const leave = vi.fn();
const find = <E extends HTMLElement>(key: string) => document.querySelector<E>(key)!;
const click = (key: string) => act(async () => find(key).click());
const set = (key: string, value: string) => {
  find<HTMLInputElement>(key).value = value;
};
const send = () => click("form button:not([type=button])");
const text = () => document.body.textContent ?? "";
const button = (label: string) =>
  act(async () =>
    [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click(),
  );
const open = () => act(async () => root.render(<VerifiedRegistration />));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("location", { href: "http://localhost/register", replace: leave });
  locale = "en";
  Object.values(api).forEach((mock) => mock.mockReset());
  api.readOptions.mockResolvedValue(options);
  api.unfinishedOwner.mockResolvedValue(null);
  api.applyForTypes.mockResolvedValue(undefined);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  leave.mockReset();
});

function account(password = "password1", confirm = password) {
  set("[name=ownerName]", "Sara Ali");
  set("[name=email]", " sara@example.test ");
  set("[name=password]", password);
  set("[name=confirm]", confirm);
}

describe("the owner account", () => {
  it("creates the account, sends the email in the vendor's language and waits for it", async () => {
    locale = "ar";
    const t = getStrings("ar");
    api.verifyOwner.mockResolvedValue({ verified: false, sent: true });
    await open();
    account();
    await send();
    expect(api.verifyOwner).toHaveBeenCalledWith("sara@example.test", "password1", "ar", "Sara Ali");
    expect(text()).toContain("sara@example.test");
    expect(find("[aria-current=step]").textContent).toContain(t.sections.steps.verify);

    api.ownerIsVerified.mockResolvedValue(false);
    await button(t.sections.verified);
    expect(find("[role=alert]").textContent).toBe(t.sections.verifyNotYet);
    await button(t.sections.verifyAgain);
    expect(api.sendOwnerVerification).toHaveBeenCalledWith("ar", false);

    api.ownerIsVerified.mockResolvedValue(true);
    await button(t.sections.verified);
    expect(find("[name=type]")).not.toBeNull();
  });

  it("offers to send the email again when the first one failed", async () => {
    const t = getStrings("en").sections;
    api.verifyOwner.mockResolvedValue({ verified: false, sent: false });
    await open();
    account();
    await send();
    expect(text()).toContain(t.verifyNotSent);
    api.sendOwnerVerification.mockRejectedValueOnce({ code: "auth/too-many-requests" });
    await button(t.verifySend);
    expect(find("[role=alert]").textContent).toBe(getStrings("en").auth.tooManyAttempts);
  });

  it.each([
    ["auth/email-already-in-use", getStrings("en").sections.errors.emailInUse],
    ["auth/weak-password", getStrings("en").signup.errors.passwordShort],
    ["auth/network-request-failed", getStrings("en").states.offlineDescription],
    ["auth/internal-error", getStrings("en").errors.generic],
  ])("explains %s", async (code, message) => {
    api.verifyOwner.mockRejectedValue({ code });
    await open();
    account();
    await send();
    expect(find("[role=alert]").textContent).toBe(message);
  });

  it("checks the form before anything is sent", async () => {
    const t = getStrings("en").signup.errors;
    await open();
    account("password1", "password2");
    await send();
    expect(find("[role=alert]").textContent).toBe(t.passwordMismatch);
    account("short");
    await send();
    expect(find("[role=alert]").textContent).toBe(t.passwordShort);
    expect(api.verifyOwner).not.toHaveBeenCalled();
  });

  it("continues with an existing account, without a name", async () => {
    const t = getStrings("en").sections;
    api.verifyOwner.mockResolvedValue({ verified: true, sent: false });
    await open();
    await button(t.resume);
    expect(document.querySelector("[name=ownerName]")).toBeNull();
    set("[name=email]", "sara@example.test");
    set("[name=password]", "password1");
    await send();
    expect(api.verifyOwner).toHaveBeenCalledWith("sara@example.test", "password1", "en", undefined);
    expect(find("[name=type]")).not.toBeNull();
  });

  it.each([
    [false, "verify"],
    [true, "business"],
  ] as const)("carries on after a reload (verified: %s)", async (verified, step) => {
    api.unfinishedOwner.mockResolvedValue({ email: "sara@example.test", verified });
    await open();
    expect(find("[aria-current=step]").textContent).toContain(getStrings("en").sections.steps[step]);
  });
});

describe("the application", () => {
  beforeEach(() => {
    api.unfinishedOwner.mockResolvedValue({ email: "sara@example.test", verified: true });
  });
  const contact = async () => {
    set("[name=contactPhone]", "01012345678");
    set("[name=contactEmail]", "shop@example.test");
    await click("#pick");
  };

  it.each(["en", "ar"] as const)("sends a new store with its delivery area (%s)", async (language) => {
    locale = language;
    const t = getStrings(language);
    await open();
    await click("[value=store]");
    // One service is the main one without asking.
    expect(document.querySelector("[type=radio]")).toBeNull();
    set('[name="store.storeName"]', "Paws");
    set('[name="store.storeDescription"]', "Food and toys");
    await contact();
    await send();
    expect(find("#coverage-error").textContent).toBe(t.signup.deliveryRequired);
    expect(find("#address-error").textContent).toBe("");

    expect(find("#cover").dataset.count).toBe("2");
    await click("#cover");
    await send();
    expect(find("[aria-current=step]").textContent).toContain(t.sections.steps.review);
    for (const value of ["Paws", "Food and toys", "+201012345678", "shop@example.test", "Nile St, Cairo"]) {
      expect(text()).toContain(value);
    }
    expect(text()).toContain(language === "ar" ? "القاهرة" : "Cairo");
    expect(api.applyForTypes).not.toHaveBeenCalled();

    await send();
    expect(find("[role=alert]").textContent).toContain(t.signup.termsRequired);
    await click("[name=terms]");
    await send();
    expect(api.applyForTypes).toHaveBeenCalledWith(
      {
        schemaVersion: 2,
        requestId: expect.any(String),
        vendorTypes: ["store"],
        primaryType: "store",
        types: {
          store: {
            storeName: "Paws",
            storeDescription: "Food and toys",
            providerProfile: {},
            deliveryCoverage: { mode: "governorates", zone: null, governorateIds: ["cairo"] },
          },
        },
        contactPhone: "+201012345678",
        contactEmail: "shop@example.test",
        contactAddress: "Nile St, Cairo",
        contactAddressLocation: place,
      },
      false,
    );
    expect(leave).toHaveBeenCalledWith(Routes.vendor.dashboard);
  });

  it("lets a mistyped email be changed", async () => {
    api.unfinishedOwner.mockResolvedValue({ email: "sara@exmaple.test", verified: false });
    await open();
    expect(text()).toContain("sara@exmaple.test");
    await button(getStrings("en").sections.otherEmail);
    expect(api.leaveOwnerAccount).toHaveBeenCalledOnce();
    expect(find("[name=ownerName]")).not.toBeNull();
  });

  it("accepts a typed address when the search gives nothing", async () => {
    await open();
    await click("[value=clinic]");
    set('[name="clinic.storeName"]', "Happy clinic");
    set('[name="clinic.storeDescription"]', "Care");
    await contact();
    await click("#type");
    await send();
    await click("[name=terms]");
    await send();
    const [payload] = api.applyForTypes.mock.calls[0];
    expect(payload.contactAddress).toBe("Somewhere");
    expect(payload).not.toHaveProperty("contactAddressLocation");
  });

  it("names every missing field and keeps what was typed", async () => {
    const t = getStrings("en");
    await open();
    await send();
    expect(find("#type-error").textContent).toBe(t.sections.chooseService);

    await click("[value=clinic]");
    await click("[value=doctor]");
    expect(document.querySelector("#type-error")).toBeNull();
    expect(text()).toContain("Clinic licence");
    set('[name="clinic.storeName"]', "Happy clinic");
    await click("#type");
    set("[name=contactPhone]", "123");
    await send();
    const errors = Object.fromEntries(
      [...document.querySelectorAll("[id$='-error']")].map((e) => [e.id, e.textContent]),
    );
    expect(errors).toEqual({
      "primary-error": t.sections.choosePrimary,
      "clinic.storeDescription-error": t.vendorTypes.errors.descriptionRequired,
      "doctor.storeName-error": t.vendorTypes.errors.nameRequired,
      "doctor.storeDescription-error": t.vendorTypes.errors.descriptionRequired,
      "doctor.specialty-error": t.vendorTypes.errors.specialtyRequired,
      "contactPhone-error": t.vendorTypes.errors.signup_missing_phone,
      "contactEmail-error": t.signup.errors.emailRequired,
      // A typed address is enough.
      "address-error": "",
    });
    expect(find<HTMLInputElement>('[name="clinic.storeName"]').value).toBe("Happy clinic");
    expect(api.applyForTypes).not.toHaveBeenCalled();
  });

  async function fillClinic() {
    await open();
    await click("[value=clinic]");
    set('[name="clinic.storeName"]', "Happy clinic");
    set('[name="clinic.storeDescription"]', "Care");
    await contact();
    await send();
    await click("[name=terms]");
    await send();
  }

  it("sends the details once more under a new key when the first key is taken", async () => {
    api.applyForTypes.mockRejectedValueOnce(new Error("key_conflict"));
    await fillClinic();
    const [first, second] = api.applyForTypes.mock.calls.map(([payload]) => payload);
    expect(second).toEqual({ ...first, requestId: expect.any(String) });
    expect(second.requestId).not.toBe(first.requestId);
    expect(leave).toHaveBeenCalled();
  });

  it("points an owner who already applied to the sign-in page", async () => {
    api.applyForTypes.mockRejectedValue(new Error("existing_application"));
    await fillClinic();
    const alert = find("[role=alert]");
    expect(alert.textContent).toContain(getStrings("en").sections.errors.existing);
    expect(alert.querySelector("a")?.getAttribute("href")).toBe(Routes.auth.login);
    expect(leave).not.toHaveBeenCalled();
  });

  it("asks for a logo only when the service accepts one", async () => {
    await open();
    await click("[value=clinic]");
    expect(document.querySelector("[type=file]")).toBeNull();
    act(() => root.unmount());

    root = createRoot(document.body.appendChild(document.createElement("div")));
    const clinic = options.requirementsByType.clinic!;
    api.readOptions.mockResolvedValue({
      ...options,
      requirementsByType: {
        ...options.requirementsByType,
        clinic: { ...clinic, fields: [...clinic.fields, "logoUrl"] },
      },
    });
    api.uploadSignupLogo.mockResolvedValue("https://files.example/logo.png");
    await open();
    await click("[value=clinic]");
    const file = new File(["x"], "logo.png", { type: "image/png" });
    const input = find<HTMLInputElement>("[type=file]");
    Object.defineProperty(input, "files", { value: [file] });
    await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
    set('[name="clinic.storeName"]', "Happy clinic");
    set('[name="clinic.storeDescription"]', "Care");
    await contact();
    await send();
    expect(api.uploadSignupLogo).not.toHaveBeenCalled();
    await click("[name=terms]");
    await send();
    expect(api.uploadSignupLogo).toHaveBeenCalledWith(file);
    expect(api.applyForTypes.mock.calls[0][0].types.clinic.logoUrl).toBe(
      "https://files.example/logo.png",
    );
  });
});
