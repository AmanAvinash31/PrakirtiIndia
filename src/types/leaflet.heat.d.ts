import "leaflet";
declare module "leaflet" {
  function heatLayer(points: Array<[number, number, number?]>, options?: Record<string, unknown>): Layer;
}
