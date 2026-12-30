import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  PlusCircle,
  Search,
  CheckCircle2,
  Activity,
  Flame,
  Users,
  SlidersHorizontal,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import IssueMap from '../components/IssueMap';
import IssueCard from '../components/IssueCard';
import { CATEGORIES } from '../utils/format';

export default function HomePage() {
  const { user, showToast, updateUserState } = useAuth();
  const [issues, setIssues] = useState([]);
  const [stats, setStats] = useState(null);
  const [blindSpotZones, setBlindSpotZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mapMode, setMapMode] = useState('pins');
  const [sort, setSort] = useState('priority');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [issuesRes, statsRes, bsRes] = await Promise.all([
        api.get('/issues', {
          params: {
            sort,
            category,
            status: statusFilter,
            search: search.trim() || undefined,
          },
        }),
        api.get('/issues/stats/summary'),
        api.get('/ai/blind-spots').catch(() => ({ data: { zones: [] } })),
      ]);
      setIssues(issuesRes.data.issues || []);
      setStats(statsRes.data);
      setBlindSpotZones(bsRes.data?.zones || []);
    } catch (err) {
      console.error('Failed to fetch civic feed:', err);
      showToast('Could not load civic issues. Is the server running?', 'error');
    } finally {
      setLoading(false);
    }
  }, [sort, category, statusFilter, search, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchData, search]);

  const handleUpvote = async (issueId) => {
    if (!user) {
      showToast('Please sign in (or click Demo Citizen: Arjun) to upvote.', 'info');
      return;
    }
    try {
      const { data } = await api.patch(`/issues/${issueId}/upvote`);
      setIssues((prev) => prev.map((i) => (i._id === issueId ? data.issue : i)));
      showToast(
        data.upvoted ? 'Impact boosted! Added your voice.' : 'Removed upvote.',
        data.upvoted ? 'success' : 'info'
      );
      const statsRes = await api.get('/issues/stats/summary');
      setStats(statsRes.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Upvote failed.', 'error');
    }
  };

  const handleVerify = async (issueId) => {
    if (!user) {
      showToast('Please sign in (or click Demo Citizen: Arjun) to verify.', 'info');
      return;
    }
    try {
      const { data } = await api.patch(`/issues/${issueId}/verify`);
      setIssues((prev) => prev.map((i) => (i._id === issueId ? data.issue : i)));
      if (data.user) updateUserState(data.user);
      showToast(
        data.verified
          ? `Field verification recorded! +${data.pointsAwarded} pts earned.`
          : 'Verification removed.',
        data.verified ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Verification failed.', 'error');
    }
  };

  const kpis = stats?.kpis || {
    total: 0,
    unresolved: 0,
    escalated: 0,
    resolutionRate: 0,
    totalImpact: 0,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Compact Hero Header + KPI Strip */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-900 text-white p-6 sm:p-7 shadow-elevated relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 text-[11px] font-bold uppercase tracking-wider mb-3">
              <Activity className="w-3.5 h-3.5" /> Live Hyderabad · GHMC Telemetry & AI Triage
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Spot a hazard. Let AI prioritize it. Track it until it’s fixed.
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Upload a photo for instant AI severity tagging, duplicate guard, live civic heatmaps,
              and automatic SLA escalation when repairs run overdue.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-4">
              <Link
                to="/report"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-bold shadow-sm transition-colors"
              >
                <PlusCircle className="w-4 h-4" /> Report Civic Issue
              </Link>
              <button
                type="button"
                onClick={() => setMapMode(mapMode === 'heatmap' ? 'pins' : 'heatmap')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold transition-colors"
              >
                <Flame className="w-4 h-4 text-orange-400" />
                {mapMode === 'heatmap' ? 'Show Standard Pins' : 'View Civic Heatmap'}
              </button>
            </div>
          </div>

          {/* 4 Live KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:w-[370px] shrink-0">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3.5">
              <p className="text-[11px] font-medium text-slate-300">Unresolved Active</p>
              <p className="text-2xl font-extrabold mt-0.5">{kpis.unresolved}</p>
              <p className="text-[10px] text-sky-200 mt-0.5">{kpis.total} total tracked</p>
            </div>
            <div className="rounded-2xl bg-red-500/20 backdrop-blur-md border border-red-400/30 p-3.5">
              <p className="text-[11px] font-medium text-red-100 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Escalated
              </p>
              <p className="text-2xl font-extrabold text-red-200 mt-0.5">{kpis.escalated}</p>
              <p className="text-[10px] text-red-100/80 mt-0.5">Past SLA deadline</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3.5">
              <p className="text-[11px] font-medium text-slate-300 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-amber-300" /> Impact Score
              </p>
              <p className="text-2xl font-extrabold mt-0.5">{kpis.totalImpact}</p>
              <p className="text-[10px] text-amber-200 mt-0.5">Citizens impacted</p>
            </div>
            <div className="rounded-2xl bg-emerald-500/20 backdrop-blur-md border border-emerald-400/30 p-3.5">
              <p className="text-[11px] font-medium text-emerald-100 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Resolution Rate
              </p>
              <p className="text-2xl font-extrabold text-emerald-200 mt-0.5">
                {kpis.resolutionRate}%
              </p>
              <p className="text-[10px] text-emerald-100/80 mt-0.5">AI verified fixes</p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Map Section */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Live Civic Map & Hotspot Heatmap
            </h2>
            <p className="text-xs text-slate-500">
              {mapMode === 'heatmap'
                ? 'Glowing thermal hotspots indicate clustered unresolved issues with high Community Impact Scores.'
                : 'Click any pin to inspect live status. Pulsing red rings mark SLA-overdue auto-escalated issues.'}
            </p>
          </div>
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Data
          </button>
        </div>

        <IssueMap
          issues={issues}
          heatmapPoints={stats?.heatmapPoints || []}
          blindSpotZones={blindSpotZones}
          mode={mapMode}
          onModeChange={setMapMode}
          height="460px"
        />
      </section>

      {/* Smart Prioritization Feed + Filters */}
      <section className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by tracking ID (CL-2026-1001), keyword, or street..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
              />
            </div>

            {/* Smart Sort */}
            <div className="flex items-center gap-2 shrink-0">
              <SlidersHorizontal className="w-4 h-4 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="priority">Sort: Highest Priority / Impact</option>
                <option value="escalated">Sort: Escalated Overdue First</option>
                <option value="recent">Sort: Most Recent</option>
                <option value="upvoted">Sort: Most Upvoted</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {['All', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  category === cat
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Issue Cards Grid */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Loading live civic reports...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-slate-200">
            <p className="text-base font-bold text-slate-800">No matching issues found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your filters or submit a new civic report.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {issues.map((issue) => (
              <IssueCard
                key={issue._id}
                issue={issue}
                currentUserId={user?._id}
                onUpvote={handleUpvote}
                onVerify={handleVerify}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

