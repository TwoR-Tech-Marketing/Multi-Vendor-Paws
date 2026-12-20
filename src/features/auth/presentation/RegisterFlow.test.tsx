// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStrings } from "@/shared/i18n/get-strings";
import { submitVendorSignupRequest } from "../application/vendor-signup";
import { RegisterClient } from "./RegisterClient";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("../application/vendor-signup", () => ({
  loadSignupOptions: async () => ({
    signupTypes: ["other", "trainer"],
    categories: [{ id: "care", nameEn: "Pet care", nameAr: "رعاية الحيوانات", order: 1 }],
  }),
  loadSignupGovernorates: async () => [],
  submitVendorSignupRequest: vi.fn(),
  uploadSignupLogo: vi.fn(),
}));
let locale: "ar" | "en" = "en";
vi.mock("@/shared/preferences/PreferencesContext", () => ({
  useStrings: () => getStrings(locale),
  usePreferences: () => ({
    strings: getStrings(locale), locale, dir: locale === "ar" ? "rtl" : "ltr",
    theme: "tenderpaws", resolvedMode: locale === "ar" ? "light" : "dark",
  }),
}));

let root: Root;
let drag: () => void;
const scroll = vi.fn();
const t = getStrings("en");
const point = { lat: 30, lng: 31 };
const moved = { lat: 30.2, lng: 31.3 };
const place = {
  id: "id", formattedAddress: "Cairo, Egypt", location: { toJSON: () => point },
  fetchFields: async () => ({}),
};

function field(selector: string) {
  return document.querySelector<HTMLInputElement>(selector)!;
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function click(selector: string) {
  await act(async () => field(selector).click());
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLElement.prototype.scrollIntoView = scroll;
  const listener = () => ({ remove: vi.fn() });
  vi.stubGlobal("google", { maps: {
    Map: class { addListener = listener; setCenter = vi.fn(); },
    Marker: class {
      setPosition = vi.fn();
      setMap = vi.fn();
      getPosition = () => ({ toJSON: () => moved });
      addListener(_event: string, fn: () => void) { drag = fn; return listener(); }
    },
    Circle: class { setMap = vi.fn(); setRadius = vi.fn(); setCenter = vi.fn(); getBounds = () => null; },
    Geocoder: class {
      geocode = async () => ({ results: [{ formatted_address: place.formattedAddress, place_id: place.id }] });
    },
    importLibrary: async () => ({
      AutocompleteSessionToken: class {},
      AutocompleteSuggestion: {
        fetchAutocompleteSuggestions: async () => ({
          suggestions: [{ placePrediction: { text: "Cairo", toPlace: () => place } }],
        }),
      },
    }),
  } });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<RegisterClient />));
  act(() => {
    const values = ["Owner", "test@example.org", "0100", "password", "password"];
    document.querySelectorAll<HTMLInputElement>("form input").forEach((input, i) => type(input, values[i]));
  });
  await click('[type="submit"]');
  await click('[value="clinic"]');
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  locale = "en";
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("bypasses native validation, shows all errors and scrolls to the first invalid control", async () => {
  const form = document.querySelector("form")!;
  const invalid = vi.fn();
  form.addEventListener("invalid", invalid, true);
  expect(form.noValidate).toBe(true);
  await click('[value="doctor"]');
  await click('[type="submit"]');
  await act(async () => vi.advanceTimersByTimeAsync(30));
  expect(invalid).not.toHaveBeenCalled();
  expect(form.querySelectorAll('[aria-invalid="true"]')).toHaveLength(6);
  expect(form.textContent).toContain(t.vendorTypes.errors.nameRequired);
  expect(form.textContent).toContain(t.signup.errors.addressRequired);
  expect(document.activeElement).toBe(field('[aria-invalid="true"]'));
  expect(scroll.mock.contexts[0]).toBe(document.activeElement);
});

it.each(["picked", "edited", "device"])("submits the clinic address (%s)", async mode => {
  expect(document.querySelectorAll('[role="combobox"]')).toHaveLength(1);
  const address = field("#contactAddress");
  act(() => {
    type(field("form input:not([type])"), "Clinic");
    type(field("textarea"), "Pet care");
    type(field('[type="tel"]'), "01012345678");
    type(field('[type="email"]'), "clinic@example.org");
  });
  if (mode === "device") {
    vi.stubGlobal("navigator", { geolocation: {
      getCurrentPosition: (success: PositionCallback) => success({
        coords: { latitude: point.lat, longitude: point.lng },
      } as GeolocationPosition),
    } });
    await act(async () => Array.from(document.querySelectorAll("button"))
      .find(button => button.textContent === t.coverage.location)!.click());
  } else {
    act(() => type(address, "Cai"));
    await act(async () => vi.advanceTimersByTimeAsync(300));
    await click('[role="option"]');
  }
  expect(address.value).toBe(place.formattedAddress);
  const map = '[role="region"][aria-label="Business address"]';
  expect(field(map)?.hidden).toBe(false);
  act(() => drag());
  if (mode === "edited") {
    act(() => type(address, "My street"));
    expect(field(map)).toBeNull();
  }
  await click('[type="submit"]');
  await click('[type="checkbox"]');
  await click('[type="submit"]');
  expect(submitVendorSignupRequest).toHaveBeenCalledOnce();
  const payload = vi.mocked(submitVendorSignupRequest).mock.calls[0][0];
  expect(payload).not.toHaveProperty("deliveryCoverage");
  expect(payload.contactPhone).toBe("+201012345678");
  expect(payload.phone).toBe("0100");
  expect(payload.contactAddress).toBe(address.value);
  if (mode === "edited") expect(payload).not.toHaveProperty("contactAddressLocation");
  else expect(payload.contactAddressLocation).toEqual({
    ...moved, placeId: place.id, formattedAddress: place.formattedAddress,
  });
});

it("ignores a late keyboard selection after a manual edit", async () => {
  const address = field("#contactAddress");
  act(() => type(address, "Cai"));
  await act(async () => vi.advanceTimersByTimeAsync(300));
  for (const key of ["ArrowDown", "Enter"]) {
    act(() => { address.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });
  }
  expect(field('[type="submit"]').disabled).toBe(true);
  await act(async () => type(address, "Manual address"));
  expect(address.value).toBe("Manual address");
  expect(field('[type="submit"]').disabled).toBe(false);
  expect(field('[role="region"]')).toBeNull();
});

it("shows Arabic inline errors and an RTL address field", async () => {
  locale = "ar";
  await click('[value="groomer"]');
  await click('[type="submit"]');
  const ar = getStrings("ar").signup;
  expect(field("#contactAddress").closest("[dir]")?.getAttribute("dir")).toBe("rtl");
  expect(field('label[for="contactAddress"]').textContent).toContain(ar.fields.contactAddress);
  expect(field("#contactAddress-error").textContent).toBe(ar.errors.addressRequired);
});

it("keeps the store delivery center required after dragging the business pin", async () => {
  await click('[value="store"]');
  act(() => type(field("#contactAddress"), "Cai"));
  await act(async () => vi.advanceTimersByTimeAsync(300));
  await click('[role="option"]');
  expect(document.querySelectorAll('[role="region"]')).toHaveLength(2);
  act(() => drag());
  await click('[type="submit"]');
  expect(field("#area-error").textContent).toBe(t.signup.deliveryRequired);
});

it.each(["en", "ar"] as const)("requires, reviews and submits the service category in %s", async language => {
  locale = language;
  await click('[value="other"]');
  const copy = getStrings(language).vendorTypes;
  act(() => {
    type(field("form input:not([type])"), "Paws");
    type(field("textarea"), "Pet support");
    type(field('[type="tel"]'), "01012345678");
    type(field('[type="email"]'), "pets@example.org");
    type(field("#contactAddress"), "Street");
    type(field('[name="categorySuggestion"]'), "  Pet sitting  ");
  });
  expect(field('[name="categorySuggestion"]').maxLength).toBe(120);
  await click('[type="submit"]');
  expect(field("#serviceCategoryId-error").textContent).toBe(copy.errors.signup_missing_category);
  await click("#serviceCategoryId");
  await click('[role="option"][aria-selected="false"]');
  await click('[type="submit"]');
  expect(document.body.textContent).toContain(language === "ar" ? "رعاية الحيوانات" : "Pet care");
  expect(document.body.textContent).toContain("Pet sitting");
  await click('[type="checkbox"]');
  await click('[type="submit"]');
  expect(submitVendorSignupRequest).toHaveBeenCalledWith(expect.objectContaining({
    vendorType: "other", serviceCategoryId: "care", categorySuggestion: "Pet sitting",
  }));
});

it.each(["en", "ar"] as const)("validates the contact mobile inline in %s", async language => {
  locale = language;
  const phone = field('[type="tel"]');
  act(() => type(phone, "01312345678"));
  await click('[type="submit"]');
  expect(phone.getAttribute("aria-invalid")).toBe("true");
  expect(field("#contactPhone-error").textContent).toBe(
    getStrings(language).vendorTypes.errors.signup_missing_phone,
  );
  act(() => type(phone, "+20 115 123 4567"));
  expect(phone.value).toBe("+20 115 123 4567");
  expect(field("#contactPhone-error")).toBeNull();
});
