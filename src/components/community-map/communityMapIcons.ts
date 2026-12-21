import L, { type DivIcon } from "leaflet";
import { MapPin } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

export const currentLocationIcon: DivIcon = L.divIcon({
  className: "rastro-current-location-icon",
  html: `<span class="rastro-current-location-pin">${renderToStaticMarkup(
    createElement(MapPin, { size: 23, strokeWidth: 2.4, "aria-hidden": true }),
  )}</span>`,
  iconSize: [42, 48],
  iconAnchor: [21, 45],
});
