import { useEffect } from "react";
import { useMap } from "react-leaflet";
import * as L from "leaflet";
import "leaflet.heat";

type HeatPoint = [number, number, number];
export default function HeatLayer({ points, visible = true }: { points: HeatPoint[]; visible?: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (!visible || points.length === 0) return;
    const layer = L.heatLayer(points, {
      radius: 30,
      blur: 24,
      maxZoom: 8,
      minOpacity: 0.28,
      max: 1,
      gradient: { 0.18: "#245f9b", 0.42: "#2f9c91", 0.66: "#a8bd55", 0.84: "#f0a23c", 1: "#d94b35" }
    });
    layer.addTo(map);
    return () => { map.removeLayer(layer); };
  }, [map, points, visible]);
  return null;
}
