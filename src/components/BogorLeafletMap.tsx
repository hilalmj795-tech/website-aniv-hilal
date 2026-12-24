'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { GeoJsonObject } from 'geojson';
import bogorBoundaries from '@/data/bogor-boundaries.json';
import { EnrichedPlace } from '@/lib/types';

interface BogorLeafletMapProps {
  places: EnrichedPlace[];
  selectedPlaceId: string;
  onSelectPlace: (placeId: string) => void;
}

function createPinIcon(place: EnrichedPlace, isSelected: boolean): L.DivIcon {
  const bg =
    place.status === 'done'
      ? '#006D41'
      : place.status === 'active'
      ? '#6F3326'
      : '#86736F';
  const label = place.status === 'done' ? '✓' : String(place.order);
  const haloHtml =
    isSelected || place.status === 'active'
      ? `<span class="custom-pin-halo" style="position:absolute;inset:-6px;border-radius:9999px;background:${bg};opacity:0.28;"></span>`
      : '';

  return L.divIcon({
    className: 'custom-pin-wrapper',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
    html: `
      <div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
        ${haloHtml}
        <div style="
          position:relative;
          width:30px;
          height:30px;
          border-radius:9999px;
          background:${bg};
          color:#FFFFFF;
          border:2.5px solid #FFFFFF;
          box-shadow:0 4px 10px rgba(33,26,21,0.28);
          display:flex;
          align-items:center;
          justify-content:center;
          font-family:'Spline Sans Mono',monospace;
          font-size:12px;
          font-weight:600;
          transform:${isSelected ? 'scale(1.14)' : 'scale(1)'};
          transition:transform 180ms ease;
        ">${label}</div>
      </div>
    `,
  });
}

export default function BogorLeafletMap({
  places,
  selectedPlaceId,
  onSelectPlace,
}: BogorLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-6.605, 106.84],
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
      minZoom: 9,
    }).addTo(map);

    // Highlight Kota Bogor & Kabupaten Bogor administrative boundaries
    const geoLayer = L.geoJSON(bogorBoundaries as unknown as GeoJsonObject, {
      style: (feature) => {
        const region = feature?.properties?.region;
        if (region === 'kota') {
          return {
            color: '#6F3326',
            weight: 2.2,
            fillColor: '#FFEDE9',
            fillOpacity: 0.35,
          };
        }
        return {
          color: '#4B6252',
          weight: 2,
          dashArray: '6 4',
          fillColor: '#DEF7E2',
          fillOpacity: 0.25,
        };
      },
      onEachFeature: (feature, layer) => {
        const name = feature?.properties?.name;
        if (name) {
          layer.bindTooltip(name, {
            sticky: false,
            direction: 'center',
            className: 'font-label text-label-sm',
          });
        }
      },
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    // Fit nicely around places or Kota Bogor area
    const bounds = geoLayer.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [16, 16], maxZoom: 11 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markerByIdRef.current.clear();
    };
  }, []);

  // Re-render trail polyline and numbered markers whenever places or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    const ordered = [...places].sort((a, b) => a.order - b.order);
    if (ordered.length >= 2) {
      const coords = ordered.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(coords, {
        color: '#8C4A3B',
        weight: 3,
        dashArray: '7 6',
        opacity: 0.9,
      }).addTo(layer);
    }

    ordered.forEach((place) => {
      const isSelected = place.id === selectedPlaceId;
      const marker = L.marker([place.lat, place.lng], {
        icon: createPinIcon(place, isSelected),
        zIndexOffset: isSelected ? 500 : place.order * 10,
      });

      const statusText =
        place.status === 'done'
          ? 'Selesai'
          : place.status === 'active'
          ? 'Aktif Sekarang'
          : 'Belum Dikunjungi';

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '195px';
      popupEl.style.padding = '4px 2px';
      popupEl.innerHTML = `
        <div style="font-family:'Spline Sans Mono',monospace;font-size:11px;color:#6F3326;margin-bottom:2px;">
          #${place.order} • ${place.time} • ${statusText}
        </div>
        <div style="font-weight:600;font-size:14px;color:#211A15;margin-bottom:6px;">
          ${place.name.replace(/</g, '&lt;')}
        </div>
        <a href="${place.gmapsUrl.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer"
           style="display:inline-flex;align-items:center;gap:4px;background:#6F3326;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;padding:6px 12px;border-radius:9999px;">
          Buka di Google Maps ↗
        </a>
      `;

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        onSelectRef.current(place.id);
      });
      marker.addTo(layer);
      markerByIdRef.current.set(place.id, marker);
    });
  }, [places, selectedPlaceId]);

  // Smooth pan to selected marker without jarring jumps
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerByIdRef.current.get(selectedPlaceId);
    if (!map || !marker) return;
    const latlng = marker.getLatLng();
    map.panTo(latlng, { animate: true, duration: 0.45 });
  }, [selectedPlaceId]);

  function handleZoomIn() {
    mapRef.current?.zoomIn();
  }

  function handleZoomOut() {
    mapRef.current?.zoomOut();
  }

  function handleFitRoute() {
    const map = mapRef.current;
    if (!map || places.length === 0) return;
    const bounds = L.latLngBounds(places.map((p) => [p.lat, p.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }

  return (
    <div className="relative w-full h-72 sm:h-80 bg-surface-container overflow-hidden bogor-warm-tiles">
      <div ref={containerRef} className="w-full h-full" />

      {/* Custom Map Zoom & Fit Controls */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-gutter-xs">
        <button
          type="button"
          onClick={handleFitRoute}
          title="Lihat seluruh rute Bogor"
          aria-label="Lihat seluruh rute Bogor"
          className="h-8 px-gutter-sm rounded-full bg-surface-container-lowest/95 border border-outline-variant text-primary font-label text-label-sm shadow-sm hover:bg-surface-container flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
            fit_screen
          </span>
          <span className="hidden sm:inline">Rute</span>
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Perkecil peta"
          className="w-8 h-8 rounded-full bg-surface-container-lowest/95 border border-outline-variant text-on-surface shadow-sm flex items-center justify-center hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
            remove
          </span>
        </button>
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Perbesar peta"
          className="w-8 h-8 rounded-full bg-surface-container-lowest/95 border border-outline-variant text-on-surface shadow-sm flex items-center justify-center hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
            add
          </span>
        </button>
      </div>

      {/* Map Legend */}
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 z-[400] flex flex-wrap items-center justify-between gap-gutter-xs rounded-sm bg-surface-container-lowest/95 border border-outline-variant px-gutter-sm py-gutter-xs shadow-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-1 text-label-sm font-label text-tertiary">
            <span className="w-2.5 h-2.5 rounded-full bg-success" /> Selesai
          </span>
          <span className="inline-flex items-center gap-1 text-label-sm font-label text-primary">
            <span className="w-2.5 h-2.5 rounded-full bg-primary" /> Aktif
          </span>
          <span className="inline-flex items-center gap-1 text-label-sm font-label text-on-surface-variant">
            <span className="w-2.5 h-2.5 rounded-full bg-outline" /> Belum
          </span>
        </div>
        <span className="font-label text-label-sm text-on-surface-variant">
          Kota &amp; Kab. Bogor
        </span>
      </div>
    </div>
  );
}
