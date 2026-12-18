import { afterEach, expect, it, vi } from "vitest";
import { TP_COLOR_VALUES } from "@/shared/theme/tokens.generated";
import { createCoverageMap } from "./coverage-map";

afterEach(() => vi.unstubAllGlobals());

it("restricts search, syncs the circle and keeps click and drag available after search errors", async () => {
  const point = { toJSON: () => ({ lat: 30, lng: 31 }) };
  const remove = vi.fn();
  const addListener = vi.fn(() => ({ remove }));
  const setCenter = vi.fn();
  const setRadius = vi.fn();
  const setPosition = vi.fn();
  const onPick = vi.fn();
  const onSearchError = vi.fn();
  const configure = vi.fn();
  class Search extends EventTarget {
    constructor(options: object) { super(); configure(options); }
    setAttribute = vi.fn();
  }
  const maps = {
    Map: class { addListener = addListener; setCenter = setCenter; fitBounds = vi.fn(); },
    Marker: class {
      addListener = addListener;
      setPosition = setPosition;
      getPosition = () => point;
      setMap = vi.fn();
    },
    Circle: class {
      setCenter = setCenter;
      setRadius = setRadius;
      getBounds = () => ({});
      setMap = vi.fn();
    },
    importLibrary: vi.fn(async () => ({ PlaceAutocompleteElement: Search })),
  };
  vi.stubGlobal("window", { google: { maps } });
  const replaceChildren = vi.fn();
  const host = { replaceChildren, clientHeight: 300 } as unknown as HTMLElement;
  const controller = new AbortController();
  const update = await createCoverageMap(host, host, {
    colors: TP_COLOR_VALUES.tenderpaws.dark, locale: "ar", placeholder: "",
    onPick, onSearchError, onMapError: vi.fn(), onSearchReady: vi.fn(),
  }, controller.signal);
  expect(maps.importLibrary).toHaveBeenCalledWith("places");
  expect(configure).toHaveBeenCalledWith({ includedRegionCodes: ["eg"], requestedLanguage: "ar" });
  const input: Search = replaceChildren.mock.calls[0][0];
  const fetchFields = vi.fn(async () => ({}));
  input.dispatchEvent(Object.assign(new Event("gmp-select"), {
    placePrediction: { toPlace: () => ({ location: point, fetchFields }) },
  }));
  await Promise.resolve();
  expect(fetchFields).toHaveBeenCalledWith({ fields: ["location"] });
  expect(onPick).toHaveBeenCalledWith(30, 31);
  update({ lat: 30, lng: 31, radiusMeters: 2000 });
  expect(setCenter).toHaveBeenCalledTimes(2);
  expect(setPosition).toHaveBeenCalledWith(point.toJSON());
  expect(setRadius).toHaveBeenCalledWith(2000);
  input.dispatchEvent(new Event("gmp-error"));
  expect(onSearchError).toHaveBeenCalledOnce();
  const listeners = Object.fromEntries(addListener.mock.calls as unknown as [string, (e?: object) => void][]);
  listeners.click({ latLng: point });
  listeners.dragend();
  expect(onPick).toHaveBeenCalledTimes(3);
  controller.abort();
  expect(remove).toHaveBeenCalledTimes(2);
});
