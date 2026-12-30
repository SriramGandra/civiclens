import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Radar,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  EyeOff,
  CheckCircle2,
  MapPin,
  ArrowRight,
  Loader2,
  Users,
  ShieldAlert,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import IssueMap from '../components/IssueMap';

const TIER_STYLES = {
  'Critical Blind Spot': {
    card: 'border-fuchsia-300 ring-1 ring-fuchsia-100',
    badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
    bar: 'bg-gradient-to-r from-fuchsia-600 to-rose-500',
    scoreText: 'text-fuchsia-700',
  },
  Underserved: {
    card: 'border-amber-300 ring-1 ring-amber-100',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    bar: 'bg-gradient-to-r from-amber-500 to-orange-500',
    scoreText: 'text-amber-700',
  },
  Watchlist: {
    card: 'border-blue-200',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    bar: 'bg-blue-500',
    scoreText: 'text-blue-700',
  },
  'Well-Covered': {
    card: 'border-emerald-200',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
    scoreText: 'text-emerald-700',
  },
};

export default function BlindSpotsPage() {
  const { showToast } = useAuth();
  const [data, setData] = useState(null);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mapMode, setMapMode] = useState('blindspots');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [tierFilter, setTierFilter] = useState('All');

  const fetchBlindSpots = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) setRefreshing(true);
        const [bsRes, issuesRes] = await Promise.all([
          api.get('/ai/blind-spots', { params: forceRefresh ? { refresh: 'true' } : undefined }),
          api.get('/issues'),
        ]);
        setData(bsRes.data);
        setIssues(issuesRes.data.issues || []);
        if (forceRefresh) {
          showToast('AI Civic Blind Spot analysis refreshed!', 'success');
        }
      } catch (err) {
        console.error('Blind spots fetch error:', err);
        showToast('Could not load blind spot analysis.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchBlindSpots(false);
  }, [fetchBlindSpots]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-7 h-7 animate-spin text-fuchsia-600" />
        <p className="text-sm font-medium">Scanning Hyderabad neighborhoods for reporting gaps...</p>
      </div>
    );
  }

  const kpis = data?.kpis || {
    totalZones: 0,
    criticalCount: 0,
    underservedCount: 0,
    wellCoveredCount: 0,
    avgCoveragePct: 0,
  };
  const zones = data?.zones || [];
  const filteredZones =
    tierFilter === 'All' ? zones : zones.filter((z) => z.tier === tierFilter);
  const brief = data?.aiBrief;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-fuchsia-950 to-indigo-950 text-white p-6 sm:p-7 shadow-elevated relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-fuchsia-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-300/30 text-fuchsia-200 text-[11px] font-bold uppercase tracking-wider mb-3">
              <Radar className="w-3.5 h-3.5" /> AI Equity Intelligence · GHMC Hyderabad
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Civic Blind Spot Detector
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Identifies Hyderabad neighborhoods with <strong className="text-white">very few citizen reports</strong>{' '}
              despite high visible infrastructure stress — helping GHMC reach underserved areas where
              awareness, language, or digital barriers suppress reporting.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => fetchBlindSpots(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Analyzing with Gemini...' : 'Refresh AI Equity Brief'}
              </button>
              <Link
                to="/report"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold transition-colors"
              >
                File Report in Underserved Zone <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 4 Equity KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:w-[370px] shrink-0">
            <div className="rounded-2xl bg-fuchsia-500/20 backdrop-blur-md border border-fuchsia-300/30 p-3.5">
              <p className="text-[11px] font-medium text-fuchsia-100 flex items-center gap-1">
                <EyeOff className="w-3.5 h-3.5" /> Critical Blind Spots
              </p>
              <p className="text-2xl font-extrabold text-fuchsia-200 mt-0.5">{kpis.criticalCount}</p>
              <p className="text-[10px] text-fuchsia-100/80 mt-0.5">Near-zero reporting</p>
            </div>
            <div className="rounded-2xl bg-amber-500/20 backdrop-blur-md border border-amber-300/30 p-3.5">
              <p className="text-[11px] font-medium text-amber-100 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Underserved
              </p>
              <p className="text-2xl font-extrabold text-amber-200 mt-0.5">{kpis.underservedCount}</p>
              <p className="text-[10px] text-amber-100/80 mt-0.5">Needs ward outreach</p>
            </div>
            <div className="rounded-2xl bg-emerald-500/20 backdrop-blur-md border border-emerald-300/30 p-3.5">
              <p className="text-[11px] font-medium text-emerald-100 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Well-Covered
              </p>
              <p className="text-2xl font-extrabold text-emerald-200 mt-0.5">{kpis.wellCoveredCount}</p>
              <p className="text-[10px] text-emerald-100/80 mt-0.5">Active citizen voice</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3.5">
              <p className="text-[11px] font-medium text-slate-300 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-sky-300" /> City Coverage
              </p>
              <p className="text-2xl font-extrabold mt-0.5">{kpis.avgCoveragePct}%</p>
              <p className="text-[10px] text-sky-200 mt-0.5">Across {kpis.totalZones} zones</p>
            </div>
          </div>
        </div>
      </section>

      {/* Live AI Equity Brief */}
      {brief && (
        <section className="rounded-2xl bg-white border border-fuchsia-200 shadow-soft p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-fuchsia-600 to-indigo-600 text-white flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {brief.headline}
                </h2>
                <p className="text-[11px] font-semibold text-fuchsia-700">
                  {brief.source === 'gemini'
                    ? `✦ Generated live by Gemini Flash${brief.model ? ` (${brief.model})` : ''}`
                    : '⚡ Equity Heuristic Analysis'}
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{brief.summary}</p>

          {brief.recommendations && brief.recommendations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              {brief.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-fuchsia-50/70 border border-fuchsia-100 text-xs text-slate-800 flex items-start gap-2"
                >
                  <span className="shrink-0 w-5 h-5 rounded-full bg-fuchsia-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="leading-snug font-medium">{rec}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Interactive Radar Map */}
      <section className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <h2 className="text-lg font-extrabold text-slate-900">
            Hyderabad Reporting Coverage Radar
          </h2>
          <p className="text-xs text-slate-500">
            Dashed purple circles mark high-stress neighborhoods with almost zero reports. Click any
            zone to inspect or file a proactive report.
          </p>
        </div>

        <IssueMap
          issues={issues}
          blindSpotZones={zones}
          mode={mapMode}
          onModeChange={setMapMode}
          selectedCenter={selectedCenter}
          height="460px"
        />
      </section>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Critical Blind Spot', 'Underserved', 'Watchlist', 'Well-Covered'].map((tier) => (
          <button
            key={tier}
            onClick={() => setTierFilter(tier)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
              tierFilter === tier
                ? tier === 'Critical Blind Spot'
                  ? 'bg-fuchsia-700 text-white border-fuchsia-700'
                  : 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tier}
          </button>
        ))}
      </div>

      {/* Neighborhood Blind Spot Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredZones.map((zone) => {
          const st = TIER_STYLES[zone.tier] || TIER_STYLES.Watchlist;
          return (
            <article
              key={zone.id}
              className={`bg-white rounded-2xl border shadow-soft p-5 flex flex-col gap-3.5 transition-all hover:shadow-elevated ${st.card}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badge}`}
                  >
                    <ShieldAlert className="w-3 h-3" /> {zone.tier}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-1.5 leading-snug">
                    {zone.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">{zone.ward}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-2xl font-extrabold leading-none ${st.scoreText}`}>
                    {zone.blindSpotScore}
                  </p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                    Blind Score
                  </p>
                </div>
              </div>

              {/* Actual vs Expected Coverage Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600">
                    Reports: <strong className="text-slate-900">{zone.actualReports}</strong> /{' '}
                    {zone.expectedReports} expected
                  </span>
                  <span className={st.scoreText}>{zone.coveragePct}% covered</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${st.bar}`}
                    style={{ width: `${Math.max(4, zone.coveragePct)}%` }}
                  />
                </div>
              </div>

              {/* Scores Row */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-orange-50/70 border border-orange-100">
                  <span className="text-orange-700/80 font-medium">Visible Infra Stress</span>
                  <p className="font-extrabold text-orange-700 text-sm">
                    {zone.infrastructureRiskScore}/100
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-fuchsia-50/70 border border-fuchsia-100">
                  <span className="text-fuchsia-700/80 font-medium">Reporting Barrier</span>
                  <p className="font-extrabold text-fuchsia-700 text-sm">
                    {zone.barrierScore}/100
                  </p>
                </div>
              </div>

              {/* Indicators */}
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Visible Infrastructure Signals
                </p>
                <div className="flex flex-wrap gap-1">
                  {zone.visibleIndicators.map((ind) => (
                    <span
                      key={ind}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              </div>

              {/* Suspected Barrier */}
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Suspected Reporting Barrier
                </p>
                <p className="text-xs text-slate-600 leading-snug">{zone.reportingBarriers[0]}</p>
              </div>

              {/* Action Footer */}
              <div className="mt-auto pt-3 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMapMode('blindspots');
                    setSelectedCenter([zone.lat, zone.lng]);
                    window.scrollTo({ top: 380, behavior: 'smooth' });
                  }}
                  className="flex-1 flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" /> Locate
                </button>
                <Link
                  to={`/report?lat=${zone.lat}&lng=${zone.lng}&address=${encodeURIComponent(
                    `${zone.name}, ${zone.ward}, Hyderabad`
                  )}`}
                  className="flex-[1.6] flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-900 hover:bg-fuchsia-700 text-white text-xs font-bold transition-colors"
                >
                  Dispatch Report <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

