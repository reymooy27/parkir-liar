import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN ?? '';

function makePinImage(): ImageData {
  const w = 30;
  const h = 40;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(15, 15, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7, 20);
  ctx.lineTo(23, 20);
  ctx.lineTo(15, 39);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(15, 15, 5, 0, Math.PI * 2);
  ctx.fill();
  return ctx.getImageData(0, 0, w, h);
}

const KUPANG = {
  center: [123.6064, -10.1772] as [number, number],
  bounds: [
    [123.45, -10.3],
    [123.75, -10.08],
  ] as [[number, number], [number, number]],
};

export function MapContainer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const draftMarkerRef = useRef<mapboxgl.Marker | null>(null);

  const setDraft = useStore((s) => s.setDraft);
  const setSelectedPinId = useStore((s) => s.setSelectedPinId);
  const setReportMode = useStore((s) => s.setReportMode);
  const draft = useStore((s) => s.draft);
  const reportMode = useStore((s) => s.reportMode);
  const refreshKey = useStore((s) => s.refreshKey);

  async function loadPins() {
    const map = mapRef.current;
    if (!map) return;
    const bounds = map.getBounds();
    if (!bounds) return;
    const bbox = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
      .map((n) => n.toFixed(5))
      .join(',');
    try {
      const pins = await api.listPins(bbox);
      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: pins.map((p) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
          properties: { id: p.id },
        })),
      };
      const source = map.getSource('pins') as mapboxgl.GeoJSONSource | undefined;
      source?.setData(geojson);
    } catch {
      /* keep last data on error */
    }
  }

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: KUPANG.center,
      zoom: 12,
      minZoom: 11,
      maxZoom: 18,
      maxBounds: KUPANG.bounds,
      attributionControl: true,
    });
    mapRef.current = map;

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(
      new mapboxgl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }),
      'top-right',
    );

    map.on('load', () => {
      map.addSource('pins', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterMaxZoom: 16,
        clusterRadius: 50,
      });

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'pins',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#f97316',
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 26],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'pins',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 },
        paint: { 'text-color': '#ffffff' },
      });

      if (!map.hasImage('pin')) map.addImage('pin', makePinImage());

      map.addLayer({
        id: 'unclustered-point',
        type: 'symbol',
        source: 'pins',
        filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': 'pin',
          'icon-size': 1,
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
        },
      });

      map.on('click', 'clusters', (e) => {
        const feature = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })[0];
        if (!feature) return;
        const clusterId = feature.properties?.cluster_id as number;
        const source = map.getSource('pins') as mapboxgl.GeoJSONSource;
        const coordinates = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: coordinates, zoom });
        });
      });

      map.on('click', 'unclustered-point', (e) => {
        const feature = e.features?.[0];
        const id = feature?.properties?.id as string | undefined;
        if (id) setSelectedPinId(id);
      });

      for (const layer of ['clusters', 'unclustered-point']) {
        map.on('mouseenter', layer, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layer, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      map.on('click', (e) => {
        const hit = map.queryRenderedFeatures(e.point, { layers: ['clusters', 'unclustered-point'] });
        if (hit.length) return;
        if (!useStore.getState().reportMode) return;
        setDraft({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        setReportMode(false);
      });

      void loadPins();
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [setDraft, setSelectedPinId, setReportMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = reportMode ? 'crosshair' : '';
  }, [reportMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) void loadPins();
    const handler = () => void loadPins();
    map.on('moveend', handler);
    return () => {
      map.off('moveend', handler);
    };
  }, [refreshKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!draft) {
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      return;
    }
    if (!draftMarkerRef.current) draftMarkerRef.current = new mapboxgl.Marker({ color: '#2563eb' });
    draftMarkerRef.current.setLngLat([draft.lng, draft.lat]).addTo(map);
  }, [draft]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
