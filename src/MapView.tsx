import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useRef, useEffect, useState } from 'react'
import { Plus, Minus, LocateFixed } from 'lucide-react'
import { geoMercator, geoPath } from 'd3-geo'
import type { Marker, Map as GLMap, GeoJSONSource, MapGeoJSONFeature } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import boundaries from '../shared/states.json'
import { atlas } from './data'
export type Point = { id: string; lat: number; lon: number; color: string; weight: number }
type Props = {
  points: Point[]
  colors: Record<string, string>
  state: string
  onState: (s: string) => void
  onPoint: (id: string) => void
  heat: boolean
  districts?: GeoJSON.FeatureCollection
  selected?: string
  district: string
}
const shapes = boundaries as unknown as GeoJSON.FeatureCollection
const india: [number, number, number, number] = [67, 6, 98, 37.6]
const pointData = (list: Point[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: list.map((p) => ({
    type: 'Feature',
    properties: p,
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
  })),
})
function StaticView({ colors, state, points, onState, onPoint }: Props) {
  const [zoom, set] = useState(1)
  const proj = geoMercator()
    .center(state ? (atlas[state].center as [number, number]) : [82, 22.5])
    .translate([260, 260])
    .scale((state ? 1650 : 815) * zoom)
  const path = geoPath(proj)
  return (
    <div className="staticmap">
      <svg viewBox="0 0 520 520">
        {shapes.features.map((f) => {
          const name = f.properties!.state
          const poly = f.geometry as GeoJSON.MultiPolygon | GeoJSON.Polygon
          const paths = (poly.type === 'Polygon' ? [poly.coordinates] : poly.coordinates)
            .map((coords) =>
              coords.map((line) => path({ type: 'LineString', coordinates: line }) + 'Z').join(''),
            )
            .join('')
          return (
            <path
              key={name}
              d={paths}
              fill={colors[name] || '#184939'}
              stroke="#809e88"
              strokeWidth=".55"
              onClick={() => onState(name)}
            >
              <title>{name}</title>
            </path>
          )
        })}
        {points.slice(0, 2500).map((p) => {
          const [x, y] = proj([p.lon, p.lat])!
          return (
            <circle
              key={p.id}
              cx={x}
              cy={y}
              fill={p.color}
              r={points.length > 100 ? 2.2 : 6}
              onClick={() => onPoint(p.id)}
            />
          )
        })}
      </svg>
      <div className="map-buttons">
        <button aria-label="Zoom in" onClick={() => set(zoom * 1.4)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => set(zoom / 1.4)}>
          <Minus />
        </button>
      </div>
      <small>Basic map · WebGL unavailable · up to 2,500 pins</small>
    </div>
  )
}
export default function MapView(props: Props) {
  const { points, colors, state, heat, districts, district, selected } = props
  const el = useRef<HTMLDivElement>(null),
    ref = useRef<GLMap | null>(null),
    handlers = useRef(props)
  handlers.current = props
  const labels = useRef<Marker[]>([])
  const [ready, setReady] = useState(false),
    [basic, fallback] = useState(false)
  useEffect(() => {
    let cancelled = false,
      observer: ResizeObserver
    if (!document.createElement('canvas').getContext('webgl2')) {
      fallback(true)
      return
    }
    import('maplibre-gl')
      .then(({ Map, setWorkerUrl, Marker }) => {
        setWorkerUrl(workerUrl)
        if (!el.current || cancelled) return
        const m = (ref.current = new Map({
          container: el.current,
          style: {
            version: 8,
            sources: {},
            layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#092c26' } }],
          },
          attributionControl: false,
          bounds: india,
          fitBoundsOptions: { padding: 25 },
          scrollZoom: false,
          dragRotate: false,
          renderWorldCopies: false,
          maxZoom: 14,
          minZoom: 2,
        }))
        observer = new ResizeObserver(() => m.resize())
        observer.observe(el.current)
        m.on('load', () => {
          if (cancelled) return
          for (const [name, lon, lat] of [
            ['Delhi', 77.15, 28.67],
            ['Hyderabad', 78.47, 17.4],
            ['Mumbai', 72.87, 19.17],
            ['Kolkata', 88.39, 22.55],
            ['Chennai', 80.27, 13.05],
            ['Bengaluru', 77.58, 12.97],
          ] as const) {
            const label = document.createElement('div')
            label.textContent = name
            label.className = 'citylabel'
            label.style.display = 'none'
            const left = name === 'Mumbai' || name === 'Bengaluru'
            labels.current.push(
              new Marker({
                element: label,
                anchor: left ? 'right' : 'left',
                offset: [left ? -13 : 13, 0],
              })
                .setLngLat([lon, lat])
                .addTo(m),
            )
          }
          m.addSource('states', { type: 'geojson', data: shapes })
          m.addLayer({
            id: 'land',
            source: 'states',
            type: 'fill',
            paint: { 'fill-color': '#205341', 'fill-opacity': 0.96 },
          })
          m.addLayer({
            id: 'edges',
            source: 'states',
            type: 'line',
            paint: { 'line-color': '#a4d5b0', 'line-opacity': 0.54, 'line-width': 0.7 },
          })
          m.addSource('districts', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          })
          m.addLayer({
            id: 'sub',
            source: 'districts',
            type: 'line',
            paint: { 'line-color': '#ceebd3', 'line-opacity': 0.72, 'line-width': 0.7 },
          })
          m.addSource('points', {
            type: 'geojson',
            data: pointData([]),
            cluster: true,
            clusterRadius: 27,
            clusterMaxZoom: 10,
          })
          m.addSource('density', { type: 'geojson', data: pointData([]) })
          m.addLayer({
            id: 'heat',
            source: 'density',
            type: 'heatmap',
            paint: {
              'heatmap-radius': 27,
              'heatmap-intensity': 0.62,
              'heatmap-weight': ['get', 'weight'],
              'heatmap-opacity': 0.83,
              'heatmap-color': [
                'interpolate',
                ['linear'],
                ['heatmap-density'],
                0,
                'rgba(24,129,88,0)',
                0.18,
                '#63d382',
                0.5,
                '#fee46b',
                0.74,
                '#ff9746',
                1,
                '#fe583c',
              ],
            },
          })
          m.addLayer({
            id: 'clusters',
            source: 'points',
            type: 'circle',
            filter: ['has', 'point_count'],
            paint: {
              'circle-radius': ['step', ['get', 'point_count'], 8, 10, 11, 100, 15, 500, 19],
              'circle-color': '#ffbc65',
              'circle-stroke-width': 3,
              'circle-stroke-color': '#ffe7a655',
              'circle-opacity': 0.94,
            },
          })
          m.addLayer({
            id: 'pins',
            source: 'points',
            type: 'circle',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-color': ['get', 'color'],
              'circle-radius': 6,
              'circle-stroke-width': 1.6,
              'circle-stroke-color': '#edfff1',
            },
          })
          m.on('click', (e) => {
            const f = m.queryRenderedFeatures(e.point, { layers: ['pins', 'clusters', 'land'] })[0] as
              MapGeoJSONFeature | undefined
            if (!f) return
            if (f.layer.id === 'land') {
              handlers.current.onState(f.properties.state)
              return
            }
            const center = (f.geometry as GeoJSON.Point).coordinates as [number, number]
            if (f.properties.cluster) {
              ;(m.getSource('points') as GeoJSONSource)
                .getClusterExpansionZoom(f.properties.cluster_id)
                .then((zoom) => m.easeTo({ center, zoom, duration: 540 }))
            } else handlers.current.onPoint(f.properties.id)
          })
          m.on('mousemove', (e) => {
            const f = m.queryRenderedFeatures(e.point, { layers: ['pins', 'clusters', 'land'] })[0]
            m.getCanvas().style.cursor = f ? 'pointer' : 'grab'
            m.getCanvas().title = f?.properties?.point_count
              ? f.properties.point_count + ' observations'
              : f?.properties?.state || ''
          })
          m.once('idle', () => {
            if (!cancelled) el.current?.setAttribute('data-idle', 'true')
          })
          setReady(true)
        })
      })
      .catch(() => fallback(true))
    return () => {
      cancelled = true
      observer?.disconnect()
      ref.current?.remove()
      ref.current = null
    }
  }, [])
  useEffect(() => {
    const m = ref.current
    if (!m || !ready) return
    for (const label of labels.current)
      label.getElement().style.display =
        points.length && points.every((p) => p.id.startsWith('air_')) && !state ? 'block' : 'none'
    const data = pointData(points)
    ;(m.getSource('points') as GeoJSONSource).setData(data)
    ;(m.getSource('density') as GeoJSONSource).setData(heat ? data : pointData([]))
    m.setPaintProperty('clusters', 'circle-opacity', heat ? 0.14 : 0.9)
    m.setPaintProperty('clusters', 'circle-stroke-width', heat ? 0 : 3)
    m.setPaintProperty(
      'clusters',
      'circle-color',
      points.length > 100 ? '#ff9949' : points[0]?.color || '#ffbc65',
    )
    m.setPaintProperty('pins', 'circle-radius', ['case', ['==', ['get', 'id'], selected || ''], 11, 6])
    m.setPaintProperty('land', 'fill-color', [
      'match',
      ['get', 'state'],
      ...Object.keys(atlas).flatMap((k) => [k, colors[k] || '#205341']),
      '#205341',
    ] as unknown as import('maplibre-gl').ExpressionSpecification)
    m.setPaintProperty('edges', 'line-width', ['case', ['==', ['get', 'state'], state], 2.3, 0.7])
  }, [points, colors, heat, selected, ready, state])
  useEffect(() => {
    const m = ref.current
    if (!m || !ready) return
    const subset =
      districts?.features.filter(
        (f) => f.properties?.state === state && (!district || f.properties?.district === district),
      ) || []
    ;(m.getSource('districts') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: subset,
    })
    let bounds = state ? atlas[state].bounds : india
    if (district && subset.length) {
      const c = subset.flatMap(
        (f) => (f.geometry as GeoJSON.MultiPolygon).coordinates.flat(3) as number[],
      )
      const xs = c.filter((_, i) => !(i % 2)),
        ys = c.filter((_, i) => i % 2)
      bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    }
    m.fitBounds(bounds as typeof india, {
      padding: 40,
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750,
    })
  }, [ready, state, district, districts])
  if (basic) return <StaticView {...props} />
  return (
    <>
      <div ref={el} className="mapCanvas" aria-label="Interactive map of India" />
      {!ready && <div className="mapbusy">Loading map…</div>}
      <div className="map-buttons">
        <button aria-label="Zoom in" onClick={() => ref.current?.zoomIn()}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => ref.current?.zoomOut()}>
          <Minus />
        </button>
        <button
          aria-label="Reset map"
          onClick={() => {
            props.onState('')
            ref.current?.fitBounds(india, { padding: 35 })
          }}
        >
          <LocateFixed />
        </button>
      </div>
    </>
  )
}
