import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { Flame, MapPin, AlertTriangle, ArrowRight, Users, Radar } from 'lucide-react';
import { STATUS_COLORS } from '../utils/format';
import { getMediaUrl } from '../api';

// Ensure leaflet.heat always sees global L in Vite ESM builds
if (typeof window !== 'undefined') {
  window.L = L;
}

const createPinIcon = (issue) => {
  const isEscalated = issue.isEscalated && issue.status !== 'Resolved';
  const color = isEscalated
    ? STATUS_COLORS.Escalated.hex
    : STATUS_COLORS[issue.status]?.hex || '#2563EB';

  const html = `
    <div class="civic-pin-wrapper" style="width: 34px; height: 34px;">
      ${isEscalated ? '<div class="civic-pulse-ring"></div>' : ''}
      <div style="
        position: relative;
        z-index: 2;
        width: ${isEscalated ? '22px' : '18px'};
        height: ${isEscalated ? '22px' : '18px'};
        border-radius: 9999px;
        background: ${color};
        border: 3px solid #ffffff;
        box-shadow: 0 3px 10px rgba(15,23,42,0.35);
      "></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -14],
  });
};

function HeatmapLayer({ points, visible }) {
  const map = useMap();
  const layerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (!map) return undefined;

    const syncHeat = async () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }

      if (!visible || !points || points.length === 0) return;

      window.L = L;
      if (typeof L.heatLayer !== 'function') {
        await import('leaflet.heat');
      }
      if (cancelled || typeof L.heatLayer !== 'function') return;

      layerRef.current = L.heatLayer(points, {
        radius: 44,
        blur: 26,
        maxZoom: 16,
        max: 1.0,
        minOpacity: 0.45,
        gradient: {
          0.2: '#38bdf8',
          0.45: '#facc15',
          0.7: '#f97316',
          1.0: '#ef4444',
        },
      }).addTo(map);
    };

    syncHeat();

    return () => {
      cancelled = true;
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }
    };
  }, [map, points, visible]);

  return null;
}

const BLIND_SPOT_COLORS = {
  'Critical Blind Spot': { stroke: '#a21caf', fill: '#d946ef', badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200' },
  Underserved: { stroke: '#d97706', fill: '#f59e0b', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  Watchlist: { stroke: '#2563eb', fill: '#3b82f6', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  'Well-Covered': { stroke: '#059669', fill: '#10b981', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

function AutoFitBounds({ issues, blindSpotZones, selectedCenter, mode }) {
  const map = useMap();
  const fittedRef = useRef(false);
  const lastModeRef = useRef(mode);

  useEffect(() => {
    if (selectedCenter && Array.isArray(selectedCenter)) {
      map.flyTo(selectedCenter, 14, { duration: 0.8 });
      return;
    }

    const modeChanged = lastModeRef.current !== mode;
    lastModeRef.current = mode;

    if (!fittedRef.current || modeChanged) {
      if (mode === 'blindspots' && blindSpotZones && blindSpotZones.length > 0) {
        const coords = blindSpotZones.map((z) => [z.lat, z.lng]);
        const bounds = L.latLngBounds(coords);
        map.fitBounds(bounds, { padding: [52, 52], maxZoom: 12 });
        fittedRef.current = true;
        return;
      }

      if (issues && issues.length > 0) {
        const targetList =
          mode === 'heatmap'
            ? issues.filter((i) => i.status !== 'Resolved')
            : issues;
        const pool = targetList.length > 0 ? targetList : issues;
        const coords = pool
          .filter((i) => Number.isFinite(i.location?.lat) && Number.isFinite(i.location?.lng))
          .map((i) => [i.location.lat, i.location.lng]);
        if (coords.length > 0) {
          const bounds = L.latLngBounds(coords);
          map.fitBounds(bounds, { padding: [64, 64], maxZoom: mode === 'heatmap' ? 14 : 15 });
          fittedRef.current = true;
        }
      }
    }
  }, [issues, blindSpotZones, map, selectedCenter, mode]);

  return null;
}

export default function IssueMap({
  issues = [],
  heatmapPoints = [],
  blindSpotZones = [],
  mode = 'pins',
  onModeChange,
  height = '470px',
  selectedCenter = null,
  showBlindSpotToggle = true,
}) {
  const defaultCenter = [17.4486, 78.3908]; // Madhapur / HITEC City, Hyderabad cluster center

  // Always coordinate heatmap directly with the visible reports list (unresolved issues)
  const unresolvedIssues = issues.filter((i) => i.status !== 'Resolved');
  const maxImpact = Math.max(
    ...unresolvedIssues.map((i) => i.communityImpactScore || 20),
    100
  );

  const derivedHeatPoints =
    unresolvedIssues.length > 0
      ? unresolvedIssues
          .filter((i) => Number.isFinite(i.location?.lat) && Number.isFinite(i.location?.lng))
          .map((i) => {
            const base = (i.communityImpactScore || 25) / maxImpact;
            const escBoost = i.isEscalated ? 0.35 : 0;
            return [
              i.location.lat,
              i.location.lng,
              Math.min(1, Math.max(0.4, Number((base + escBoost).toFixed(2)))),
            ];
          })
      : issues.length > 0
        ? []
        : heatmapPoints;

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200/90 shadow-soft bg-white">
      {/* Top Floating Layer Toggle */}
      <div className="absolute top-3.5 right-3.5 z-[400] flex items-center gap-1 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-elevated border border-slate-200">
        <button
          type="button"
          onClick={() => onModeChange?.('pins')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            mode === 'pins'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          Standard Pins
        </button>
        <button
          type="button"
          onClick={() => onModeChange?.('heatmap')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            mode === 'heatmap'
              ? 'bg-gradient-to-r from-orange-500 to-red-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          Civic Heatmap
        </button>
        {showBlindSpotToggle && (
          <button
            type="button"
            onClick={() => onModeChange?.('blindspots')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              mode === 'blindspots'
                ? 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            Blind Spots
          </button>
        )}
      </div>

      {/* Bottom Floating Legend */}
      <div className="absolute bottom-3.5 left-3.5 z-[400] bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-elevated border border-slate-200 text-[11px] font-semibold text-slate-700">
        {mode === 'pins' ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-200 animate-pulse" />
              Escalated
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Open
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              In Progress
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Resolved
            </span>
          </div>
        ) : mode === 'blindspots' ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-fuchsia-600 ring-2 ring-fuchsia-200" />
              Critical Blind Spot
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              Underserved
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              Watchlist
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Well-Covered
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Unresolved Impact:</span>
            <div className="w-24 h-2.5 rounded-full bg-gradient-to-r from-sky-400 via-yellow-400 via-orange-500 to-red-600" />
            <span className="text-red-600 font-bold">Hotspot</span>
          </div>
        )}
      </div>

      <MapContainer
        center={defaultCenter}
        zoom={13}
        scrollWheelZoom={true}
        className={mode === 'heatmap' ? 'civic-heatmap-tiles' : ''}
        style={{ height, width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <AutoFitBounds
          issues={issues}
          blindSpotZones={blindSpotZones}
          selectedCenter={selectedCenter}
          mode={mode}
        />

        {/* Blind Spot Radar Coverage Layer */}
        {mode === 'blindspots' &&
          blindSpotZones.map((zone) => {
            const theme = BLIND_SPOT_COLORS[zone.tier] || BLIND_SPOT_COLORS.Watchlist;
            const isCritical = zone.tier === 'Critical Blind Spot';
            return (
              <Circle
                key={zone.id}
                center={[zone.lat, zone.lng]}
                radius={zone.radiusKm * 1000}
                pathOptions={{
                  color: theme.stroke,
                  fillColor: theme.fill,
                  fillOpacity: isCritical ? 0.28 : 0.16,
                  weight: isCritical ? 3 : 2,
                  dashArray: zone.tier === 'Well-Covered' ? undefined : '8 6',
                }}
              >
                <Tooltip direction="top" opacity={0.96}>
                  <div className="text-[11px] leading-snug">
                    <div className="font-extrabold text-slate-900">{zone.name}</div>
                    <div className="text-slate-600">
                      {zone.tier} · Score <strong>{zone.blindSpotScore}/100</strong>
                    </div>
                    <div className="text-slate-500">
                      Reports: <strong>{zone.actualReports}</strong> / {zone.expectedReports} expected
                    </div>
                  </div>
                </Tooltip>
                <Popup>
                  <div className="w-64 p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 leading-tight">
                          {zone.name}
                        </p>
                        <p className="text-[10px] text-slate-500">{zone.ward}</p>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold border ${theme.badge}`}
                      >
                        {zone.blindSpotScore}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <div>
                        <span className="text-slate-400">Actual Reports</span>
                        <p className="font-extrabold text-slate-900">{zone.actualReports}</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Expected</span>
                        <p className="font-extrabold text-slate-900">{zone.expectedReports}</p>
                      </div>
                      <div>
                        <span className="text-slate-400">Infra Stress</span>
                        <p className="font-extrabold text-orange-600">
                          {zone.infrastructureRiskScore}/100
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Barrier Index</span>
                        <p className="font-extrabold text-fuchsia-700">{zone.barrierScore}/100</p>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-snug">
                      <strong className="text-slate-800">Key barrier:</strong>{' '}
                      {zone.reportingBarriers[0]}
                    </p>
                    <Link
                      to={`/report?lat=${zone.lat}&lng=${zone.lng}&address=${encodeURIComponent(
                        `${zone.name}, ${zone.ward}, Hyderabad`
                      )}`}
                      className="flex items-center justify-center gap-1 w-full py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-fuchsia-700 transition-colors"
                    >
                      Report Issue in This Zone <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </Popup>
              </Circle>
            );
          })}

        {/* Heatmap layer */}
        <HeatmapLayer points={derivedHeatPoints} visible={mode === 'heatmap'} />

        {/* Interactive aligned hotspot dots & tooltips in heatmap mode */}
        {mode === 'heatmap' &&
          unresolvedIssues.map((issue) => (
            <CircleMarker
              key={`heat-${issue._id}`}
              center={[issue.location.lat, issue.location.lng]}
              radius={issue.isEscalated ? 8 : 6}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: issue.isEscalated ? '#ef4444' : '#f59e0b',
                fillOpacity: 0.95,
              }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
                <div className="text-[11px] leading-tight">
                  <div className="font-bold text-slate-900">
                    {issue.trackingId} {issue.isEscalated ? '• Escalated' : ''}
                  </div>
                  <div className="text-slate-600">{issue.title}</div>
                  <div className="font-semibold text-orange-600 mt-0.5">
                    Impact: ~{issue.communityImpactScore} residents
                  </div>
                </div>
              </Tooltip>
              <Popup>
                <div className="w-60 overflow-hidden">
                  <div className="relative h-28 bg-slate-200">
                    <img
                      src={getMediaUrl(issue.imageUrl)}
                      alt={issue.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                      {issue.trackingId}
                    </span>
                    {issue.isEscalated && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" /> Escalated
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {issue.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {issue.location.address}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold border ${
                          STATUS_COLORS[issue.status]?.bg
                        } ${STATUS_COLORS[issue.status]?.text} ${STATUS_COLORS[issue.status]?.border}`}
                      >
                        {issue.status}
                      </span>
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <Users className="w-3 h-3 text-indigo-600" /> ~{issue.communityImpactScore}
                      </span>
                    </div>
                    <Link
                      to={`/issues/${issue._id}`}
                      className="flex items-center justify-center gap-1 w-full py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-blue-600 transition-colors"
                    >
                      Track Issue <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Standard pins (hidden in pure heatmap mode so hotspots shine cleanly) */}
        {mode === 'pins' &&
          issues.map((issue) => (
            <Marker
              key={issue._id}
              position={[issue.location.lat, issue.location.lng]}
              icon={createPinIcon(issue)}
            >
              <Popup>
                <div className="w-60 overflow-hidden">
                  <div className="relative h-28 bg-slate-200">
                    <img
                      src={getMediaUrl(issue.imageUrl)}
                      alt={issue.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                      {issue.trackingId}
                    </span>
                    {issue.isEscalated && issue.status !== 'Resolved' && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" /> Escalated
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {issue.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {issue.location.address}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold border ${
                          STATUS_COLORS[issue.status]?.bg
                        } ${STATUS_COLORS[issue.status]?.text} ${STATUS_COLORS[issue.status]?.border}`}
                      >
                        {issue.status}
                      </span>
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <Users className="w-3 h-3 text-indigo-600" /> ~{issue.communityImpactScore}
                      </span>
                    </div>
                    <Link
                      to={`/issues/${issue._id}`}
                      className="flex items-center justify-center gap-1 w-full py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-blue-600 transition-colors"
                    >
                      Track Issue <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}
