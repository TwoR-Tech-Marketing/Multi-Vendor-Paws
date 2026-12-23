type Point = { lat: number; lng: number };
type Position = { toJSON(): Point };
type Listener = { remove(): void };
type MapView = {
  addListener(name: "click", fn: (event: { latLng: Position | null }) => void): Listener;
  setCenter(center: Point): void;
  fitBounds(bounds: object, padding: number): void;
};
type Place = {
  id?: string;
  formattedAddress?: string;
  location?: Position;
  fetchFields(options: { fields: string[] }): Promise<unknown>;
};
export type PlaceSelection = Event & { placePrediction: { toPlace(): Place } };

type Maps = {
  Map: new (host: HTMLElement, options: object) => MapView;
  Marker: new (options: object) => {
    setPosition(point: Point): void;
    getPosition(): Position | null;
    addListener(name: "dragend", fn: () => void): Listener;
    setMap(map: null): void;
  };
  Circle: new (options: object) => {
    setCenter(point: Point): void;
    setRadius(radius: number): void;
    getBounds(): object | null;
    setMap(map: null): void;
  };
  Geocoder: new () => {
    geocode(request: { location: Point; language: string }): Promise<{
      results: { formatted_address: string; place_id: string }[];
    }>;
  };
  importLibrary(name: "places"): Promise<{
    AutocompleteSessionToken: new () => object;
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions(request: {
        input: string; language: string; includedRegionCodes: string[]; sessionToken: object;
      }): Promise<{ suggestions: { placePrediction?: { text: { toString(): string }; toPlace(): Place } }[] }>;
    };
    PlaceAutocompleteElement: new (options: {
      includedRegionCodes: string[];
      requestedLanguage: string;
    }) => HTMLElement & { placeholder: string };
  }>;
};

declare global {
  interface Window {
    google?: { maps: Maps };
    __tpMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

let loading: Promise<Maps> | undefined;

export function loadMaps(locale: string): Promise<Maps> {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return Promise.reject(new Error("Missing Maps configuration"));

  loading = new Promise<Maps>((resolve, reject) => {
    const script = document.createElement("script");
    function fail() {
      clearTimeout(timer);
      delete window.__tpMapsReady;
      script.remove();
      loading = undefined;
      reject(new Error("Maps unavailable"));
    }
    const timer = window.setTimeout(fail, 15000);
    window.__tpMapsReady = () => {
      if (!window.google?.maps?.Map) return fail();
      clearTimeout(timer);
      delete window.__tpMapsReady;
      resolve(window.google.maps);
    };
    const query = new URLSearchParams({
      key, language: locale, region: "EG", loading: "async", callback: "__tpMapsReady",
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}
