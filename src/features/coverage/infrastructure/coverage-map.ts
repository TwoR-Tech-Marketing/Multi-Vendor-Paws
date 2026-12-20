import type { TpColorValues } from "@/shared/theme/tokens.generated";
import type { Zone } from "../domain/form";
import { loadMaps, type PlaceSelection } from "./maps-sdk";

type Options = {
  pinOnly?: boolean;
  locale: string;
  colors: TpColorValues;
  placeholder: string;
  onPick: (lat: number, lng: number) => void;
  onSearchError: () => void;
  onSearchReady: () => void;
  onMapError: () => void;
};

function mapStyles(colors: TpColorValues) {
  return [
    { elementType: "geometry", stylers: [{ color: colors.surfaceSunken }] },
    { elementType: "labels.text.fill", stylers: [{ color: colors.textSecondary }] },
    { elementType: "labels.text.stroke", stylers: [{ color: colors.surfaceRaised }] },
    { featureType: "road", elementType: "geometry.fill", stylers: [{ color: colors.surfaceRaised }] },
    { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: colors.borderDefault }] },
    { featureType: "water", elementType: "geometry", stylers: [{ color: colors.borderStrong }] },
    { featureType: "poi.business", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
  ];
}

// The SDK has one global callback even when signup shows two independent maps.
const errorHandlers = new Set<() => void>();
function notifyAuthFailure() {
  errorHandlers.forEach(handler => handler());
}

export async function createCoverageMap(
  host: HTMLElement, search: HTMLElement | null, options: Options, signal: AbortSignal,
) {
  const { colors, locale, placeholder, onPick, onSearchError, onMapError } = options;
  const maps = await loadMaps(locale);
  signal.throwIfAborted();
  const map = new maps.Map(host, {
    zoom: options.pinOnly ? 16 : 12, mapTypeControl: false, streetViewControl: false,
    clickableIcons: false, styles: mapStyles(colors),
    backgroundColor: colors.surfaceSunken,
  });
  const marker = new maps.Marker({ map, draggable: true });
  const circle = options.pinOnly ? null : new maps.Circle({
    map, clickable: false, fillColor: colors.actionPrimary, fillOpacity: 0.16,
    strokeColor: colors.actionPrimary, strokeWeight: 2,
  });
  let revision = 0;
  function pick(point?: { lat: number; lng: number }) {
    if (!point || signal.aborted) return;
    revision++;
    onPick(point.lat, point.lng);
  }
  const click = map.addListener("click", event => pick(event.latLng?.toJSON()));
  const drag = marker.addListener("dragend", () => pick(marker.getPosition()?.toJSON()));
  errorHandlers.add(onMapError);
  window.gm_authFailure = notifyAuthFailure;
  signal.addEventListener("abort", () => {
    errorHandlers.delete(onMapError);
    if (!errorHandlers.size && window.gm_authFailure === notifyAuthFailure) delete window.gm_authFailure;
    click.remove();
    drag.remove();
    marker.setMap(null);
    circle?.setMap(null);
    search?.replaceChildren();
    host.replaceChildren();
  });

  async function setupSearch() {
    const { PlaceAutocompleteElement } = await maps.importLibrary("places");
    if (signal.aborted) return;
    const input = new PlaceAutocompleteElement({
      includedRegionCodes: ["eg"], requestedLanguage: locale,
    });
    input.placeholder = placeholder;
    input.setAttribute("aria-label", placeholder);
    input.addEventListener("gmp-error", onSearchError, { signal });
    input.addEventListener("gmp-select", async event => {
      const request = ++revision;
      try {
        const place = (event as PlaceSelection).placePrediction.toPlace();
        await place.fetchFields({ fields: ["location"] });
        if (request !== revision || signal.aborted) return;
        if (place.location) pick(place.location.toJSON());
        else onSearchError();
      } catch {
        if (!signal.aborted && request === revision) onSearchError();
      }
    }, { signal });
    search?.replaceChildren(input);
    options.onSearchReady();
  }
  if (search) void setupSearch().catch(() => {
    if (!signal.aborted) onSearchError();
  });

  let radius: number | undefined;
  return ({ lat, lng, radiusMeters }: Zone) => {
    const center = { lat, lng };
    marker.setPosition(center);
    map.setCenter(center);
    if (!circle) return;
    circle.setCenter(center);
    if (radius === radiusMeters) return;
    radius = radiusMeters;
    circle.setRadius(radius);
    const bounds = circle.getBounds();
    if (search && bounds && radius > 0) map.fitBounds(bounds, host.clientHeight * 0.08);
  };
}
