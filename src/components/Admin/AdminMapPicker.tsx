import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  CAMPUS_OUTER_MASK_GEOJSON,
  getCampusBounds,
  getCampusCenter,
  getCampusMaxBounds,
} from '../../data/campusBoundary';
import { resolveMapStyle } from '../../services/mapConfig';
import type { CampusLocation, NavigationEdge } from '../../types/campus';

interface AdminMapPickerProps {
  locations: CampusLocation[];
  edges: NavigationEdge[];
  pickedLat: number | null;
  pickedLng: number | null;
  editingLocationId: string | null;
  onPickCoordinate: (lat: number, lng: number) => void;
  onSelectExistingLocation: (loc: CampusLocation) => void;
}

export const AdminMapPicker: React.FC<AdminMapPickerProps> = ({
  locations,
  edges,
  pickedLat,
  pickedLng,
  editingLocationId,
  onPickCoordinate,
  onSelectExistingLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const pickerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const resolvedStyle = resolveMapStyle('satellite', undefined, true);

  const syncEdgesLayer = (map: maplibregl.Map, list: NavigationEdge[]) => {
    const data: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: list.map((edge) => ({
        type: 'Feature',
        properties: { id: edge.id },
        geometry: {
          type: 'LineString',
          coordinates: edge.geometry,
        },
      })),
    };

    const existing = map.getSource('admin-edges-source') as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(data);
    } else {
      map.addSource('admin-edges-source', { type: 'geojson', data });
    }

    if (!map.getLayer('admin-edges-line')) {
      map.addLayer({
        id: 'admin-edges-line',
        type: 'line',
        source: 'admin-edges-source',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 3,
          'line-opacity': 0.85,
        },
      });
    }
  };

  const syncLocationMarkers = (
    map: maplibregl.Map,
    list: CampusLocation[],
    activeEditId: string | null
  ) => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const loc of list) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className =
        loc.id === activeEditId
          ? 'rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow ring-2 ring-white'
          : 'rounded-full bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow ring-1 ring-sky-400/70 hover:bg-campus-blue';
      el.textContent = loc.name;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectExistingLocation(loc);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([loc.longitude, loc.latitude])
        .addTo(map);
      markersRef.current.push(marker);
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: resolvedStyle.style,
      center: getCampusCenter(),
      zoom: 17.5,
      bearing: 90,
      minZoom: 16.5,
      maxZoom: 20,
      maxBounds: getCampusMaxBounds(),
      attributionControl: false,
    });

    map.on('load', () => {
      setMapReady(true);
      map.addSource('admin-mask-source', {
        type: 'geojson',
        data: CAMPUS_OUTER_MASK_GEOJSON as GeoJSON.Feature,
      });
      map.addLayer({
        id: 'admin-mask-fill',
        type: 'fill',
        source: 'admin-mask-source',
        paint: { 'fill-color': '#0b1324', 'fill-opacity': 0.72 },
      });

      syncEdgesLayer(map, edges);
      syncLocationMarkers(map, locations, editingLocationId);
      map.fitBounds(getCampusBounds(), {
        padding: 32,
        duration: 0,
        maxZoom: 18.2,
        bearing: 90,
      });
    });

    map.on('click', (e) => {
      onPickCoordinate(
        Number(e.lngLat.lat.toFixed(6)),
        Number(e.lngLat.lng.toFixed(6))
      );
    });

    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.resize();
          })
        : null;
    resizeObserver?.observe(containerRef.current);

    return () => {
      resizeObserver?.disconnect();
      markersRef.current.forEach((m) => m.remove());
      pickerMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncLocationMarkers(map, locations, editingLocationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations, editingLocationId, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncEdgesLayer(map, edges);
  }, [edges, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    pickerMarkerRef.current?.remove();
    pickerMarkerRef.current = null;

    if (pickedLat !== null && pickedLng !== null) {
      const el = document.createElement('div');
      el.className =
        'h-5 w-5 rounded-full border-2 border-white bg-emerald-500 shadow-lg ring-4 ring-emerald-400/50';
      pickerMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([pickedLng, pickedLat])
        .addTo(map);
    }
  }, [pickedLat, pickedLng, mapReady]);

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
      <div
        ref={containerRef}
        className="h-full w-full cursor-crosshair"
        aria-label="Admin satellite coordinate picker"
      />
      <div className="pointer-events-none absolute bottom-2 left-2 rounded-lg bg-slate-900/90 px-2.5 py-1 text-[11px] text-white backdrop-blur">
        Click anywhere on the campus satellite map to set Latitude &amp; Longitude
      </div>
    </div>
  );
};
