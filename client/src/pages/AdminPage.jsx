import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Activity,
  FastForward,
  Upload,
  Loader2,
  Users,
  Sparkles,
  ExternalLink,
  Radar,
  ArrowRight,
} from 'lucide-react';
import api, { getMediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import StatusModal from '../components/StatusModal';
import { STATUS_COLORS, SEVERITY_COLORS, formatSlaRemaining } from '../utils/format';

export default function AdminPage() {
  const { user, demoSwitch, showToast } = useAuth();
  const [issues, setIssues] = useState([]);
  const [stats, setStats] = useState(null);
  const [blindSpots, setBlindSpots] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState('all');
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [simulatingId, setSimulatingId] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [issuesRes, statsRes, bsRes] = await Promise.all([
        api.get('/issues', {
          params: {
            sort: 'escalated',
            escalated: filterMode === 'escalated' ? 'true' : undefined,
            status:
              filterMode === 'open'
                ? 'Open'
                : filterMode === 'progress'
                  ? 'In Progress'
                  : filterMode === 'resolved'
                    ? 'Resolved'
                    : undefined,
          },
        }),
        api.get('/issues/stats/summary'),
        api.get('/ai/blind-spots').catch(() => ({ data: null })),
      ]);
      setIssues(issuesRes.data.issues || []);
      setStats(statsRes.data);
      setBlindSpots(bsRes.data);
    } catch (err) {
      console.error('Admin load error:', err);
    } finally {
      setLoading(false);
    }
  }, [filterMode]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSimulateOverdue = async (issue) => {
    if (user?.role !== 'admin') {
      showToast('Switch to Municipal Admin first to trigger escalation.', 'info');
      return;
    }
    setSimulatingId(issue._id);
    try {
      const { data } = await api.post(`/issues/${issue._id}/simulate-overdue`);
      showToast(data.message, 'success');
      fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Simulation failed.', 'error');
    } finally {
      setSimulatingId('');
    }
  };

  const kpis = stats?.kpis || {
    total: 0,
    unresolved: 0,
    escalated: 0,
    resolutionRate: 0,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" /> GHMC Hyderabad Command Center
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Civic Triage & Escalation Queue
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Prioritizes auto-escalated overdue & high-impact complaints first. Upload proof-of-fix
            photos to trigger AI Resolution Verification.
          </p>
        </div>

        {user?.role !== 'admin' && (
          <button
            onClick={() => demoSwitch('admin')}
            className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            1-Click Switch to GHMC Admin
          </button>
        )}
      </div>

      {/* Role notice if viewing as citizen */}
      {user?.role !== 'admin' && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-semibold text-indigo-900">
            You are viewing the Admin Queue in read-only preview mode. Click{' '}
            <strong>GHMC Admin</strong> to update statuses, upload proof-of-fix photos, or
            test the <strong>72h Overdue Time-Jump</strong>.
          </p>
          <button
            onClick={() => demoSwitch('admin')}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
          >
            Activate Admin Mode
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-blue-600" /> Total Issues
          </p>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{kpis.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft">
          <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-500" /> Unresolved Active
          </p>
          <p className="text-3xl font-extrabold text-amber-600 mt-2">{kpis.unresolved}</p>
        </div>
        <div className="bg-red-50 rounded-2xl border border-red-200 p-5 shadow-soft">
          <p className="text-xs font-bold text-red-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Auto-Escalated Overdue
          </p>
          <p className="text-3xl font-extrabold text-red-600 mt-2">{kpis.escalated}</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-soft">
          <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Avg Resolution Rate
          </p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-2">{kpis.resolutionRate}%</p>
        </div>
      </div>

      {/* Civic Blind Spot Alert Widget */}
      {blindSpots?.kpis?.criticalCount > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-fuchsia-950 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-fuchsia-500/25 border border-fuchsia-300/30 flex items-center justify-center shrink-0">
              <Radar className="w-5 h-5 text-fuchsia-300" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                AI Civic Blind Spot Detector
              </p>
              <h3 className="text-sm font-extrabold mt-0.5">
                {blindSpots.kpis.criticalCount} Critical Underserved Zone(s) With Low Reporting Detected
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Top blind spots:{' '}
                <strong className="text-white">
                  {blindSpots.zones
                    .filter((z) => z.tier === 'Critical Blind Spot')
                    .map((z) => z.name)
                    .join(' · ')}
                </strong>
              </p>
            </div>
          </div>
          <Link
            to="/blind-spots"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold transition-colors"
          >
            Inspect Blind Spots <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Category Breakdown Mini Bars */}
      {stats?.categoryBreakdown && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-soft">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
            Category Distribution
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {Object.entries(stats.categoryBreakdown).map(([cat, count]) => {
              const pct = kpis.total ? Math.round((count / kpis.total) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700 truncate">{cat}</span>
                    <span className="text-slate-900">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All Priority Queue' },
          { key: 'escalated', label: 'Escalated Overdue' },
          { key: 'open', label: 'Open' },
          { key: 'progress', label: 'In Progress' },
          { key: 'resolved', label: 'Resolved' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterMode(tab.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              filterMode === tab.key
                ? tab.key === 'escalated'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Queue Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-soft overflow-hidden">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="py-3.5 px-4">Issue / Tracking ID</th>
                  <th className="py-3.5 px-4">Severity & Status</th>
                  <th className="py-3.5 px-4">Impact</th>
                  <th className="py-3.5 px-4">SLA Clock</th>
                  <th className="py-3.5 px-4">AI Audit</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((issue) => {
                  const sla = formatSlaRemaining(issue.slaDeadline, issue.status);
                  const isEsc = issue.isEscalated && issue.status !== 'Resolved';
                  const st = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;
                  return (
                    <tr
                      key={issue._id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isEsc ? 'bg-red-50/40' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div className="flex items-center gap-3">
                          <img
                            src={getMediaUrl(issue.imageUrl)}
                            alt={issue.title}
                            className="w-12 h-12 rounded-xl object-cover shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                to={`/issues/${issue._id}`}
                                className="font-extrabold text-slate-900 hover:text-blue-600 flex items-center gap-0.5"
                              >
                                {issue.trackingId}
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                              {isEsc && (
                                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold flex items-center gap-0.5">
                                  <AlertTriangle className="w-2.5 h-2.5" /> ESCALATED
                                </span>
                              )}
                            </div>
                            <p className="font-semibold text-slate-800 truncate">{issue.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {issue.location?.address}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`px-2 py-0.5 rounded-full font-bold border ${st.bg} ${st.text} ${st.border}`}>
                            {issue.status}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-semibold border ${SEVERITY_COLORS[issue.severity]}`}>
                            {issue.severity}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-extrabold text-slate-900">
                          <Users className="w-3.5 h-3.5 text-indigo-600" />
                          ~{issue.communityImpactScore}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            sla.overdue
                              ? 'text-red-600'
                              : issue.status === 'Resolved'
                                ? 'text-emerald-600'
                                : 'text-slate-600'
                          }`}
                        >
                          {sla.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {issue.aiAnalysis?.resolutionVerification?.isFixed === true ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                            <Sparkles className="w-3 h-3" /> Verified {issue.aiAnalysis.resolutionVerification.confidence}%
                          </span>
                        ) : issue.aiAnalysis?.resolutionVerification?.isFixed === false ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px]">
                            Needs Review
                          </span>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {issue.status !== 'Resolved' && !issue.isEscalated && (
                            <button
                              type="button"
                              disabled={simulatingId === issue._id || user?.role !== 'admin'}
                              onClick={() => handleSimulateOverdue(issue)}
                              title="Simulate 72h Time-Jump to test automatic SLA escalation"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 font-bold hover:bg-red-100 disabled:opacity-40"
                            >
                              <FastForward className="w-3 h-3" />
                              {simulatingId === issue._id ? '...' : 'Simulate Overdue'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={user?.role !== 'admin'}
                            onClick={() => setSelectedIssue(issue)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold hover:bg-blue-600 transition-colors disabled:opacity-40"
                          >
                            <Upload className="w-3 h-3" /> Update
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedIssue && (
        <StatusModal
          issue={selectedIssue}
          onClose={() => setSelectedIssue(null)}
          onUpdated={(data) => {
            showToast(
              `Updated ${data.issue.trackingId} to ${data.issue.status}${
                data.reporterBonusAwarded ? ` (+${data.reporterBonusAwarded} pts to reporter)` : ''
              }`,
              'success'
            );
            fetchData();
          }}
        />
      )}
    </div>
  );
}

