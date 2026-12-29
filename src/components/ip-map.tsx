"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";

export default function IPMap({ latitude, longitude }: { latitude: number; longitude: number }) {
  const position: [number, number] = [latitude, longitude];
  return (
    <MapContainer
      key={position.join()}
      center={position}
      zoom={9}
      scrollWheelZoom={false}
      className="z-0 h-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker
        center={position}
        radius={9}
        pathOptions={{ color: "#f7f9f5", weight: 3, fillColor: "#2b3a8c", fillOpacity: 1 }}
      />
    </MapContainer>
  );
}
