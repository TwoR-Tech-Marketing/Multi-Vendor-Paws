import { afterEach, expect, it, vi } from "vitest";
import { attachAddressSearch, lookupCenter } from "./signup-places";

afterEach(() => vi.unstubAllGlobals());

it("uses the shared Places widget and ignores a late selection after a manual edit", async () => {
  class Search extends EventTarget {
    setAttribute = vi.fn();
    remove = vi.fn();
  }
  const maps = {
    Map: class {},
    importLibrary: vi.fn(async () => ({ PlaceAutocompleteElement: Search })),
  };
  vi.stubGlobal("window", { google: { maps } });
  const replaceChildren = vi.fn();
  const host = { replaceChildren } as unknown as HTMLElement;
  const controller = new AbortController();
  const select = vi.fn();
  const cancel = await attachAddressSearch(host, "ar", "", controller.signal, select, vi.fn());
  expect(maps.importLibrary).toHaveBeenCalledWith("places");
  const widget: Search = replaceChildren.mock.calls[0][0];
  const point = { lat: 30, lng: 31 };
  const place = {
    id: "id", formattedAddress: "القاهرة", location: { toJSON: () => point },
    fetchFields: vi.fn(async () => ({})),
  };
  function pick() {
    widget.dispatchEvent(Object.assign(new Event("gmp-select"), {
      placePrediction: { toPlace: () => place },
    }));
  }
  pick();
  await Promise.resolve();
  expect(select).toHaveBeenCalledWith({ ...point, placeId: place.id, formattedAddress: place.formattedAddress });
  pick();
  cancel();
  await Promise.resolve();
  expect(select).toHaveBeenCalledOnce();
  controller.abort();
  expect(widget.remove).toHaveBeenCalledOnce();
});

it("looks up the review address for the selected center in the current language", async () => {
  const geocode = vi.fn(async () => ({ results: [{ formatted_address: "القاهرة" }] }));
  const maps = { Map: class {}, Geocoder: class { geocode = geocode; } };
  vi.stubGlobal("window", { google: { maps } });
  const location = { lat: 30, lng: 31 };
  expect(await lookupCenter(location, "ar")).toBe("القاهرة");
  expect(geocode).toHaveBeenCalledWith({ location, language: "ar" });
});
