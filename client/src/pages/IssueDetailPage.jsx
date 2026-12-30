import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  AlertTriangle,
  ThumbsUp,
  CheckCircle2,
  MapPin,
  Clock,
  Users,
  Sparkles,
  Loader2,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import api, { getMediaUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import StatusModal from '../components/StatusModal';
import {
  STATUS_COLORS,
  SEVERITY_COLORS,
  formatSlaRemaining,
  getImpactBreakdown,
  timeAgo,
} from '../utils/format';

export default function IssueDetailPage() {
  const { id } = useParams();
  const { user, showToast, updateUserState } = useAuth();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  const fetchIssue = useCallback(async () => {
    try {
      const { data } = await api.get(`/issues/${id}`);
      setIssue(data.issue);
    } catch (_err) {
      setIssue(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchIssue();
  }, [fetchIssue]);

  const handleCopyId = async () => {
    if (!issue?.trackingId) return;
    await navigator.clipboard.writeText(issue.trackingId);
    setCopied(true);
    showToast(`Copied ${issue.trackingId}`, 'info');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleUpvote = async () => {
    if (!user) {
      showToast('Sign in (or click Citizen: Arjun) to upvote.', 'info');
      return;
    }
    setBusyAction('upvote');
    try {
      const { data } = await api.patch(`/issues/${issue._id}/upvote`);
      setIssue(data.issue);
      showToast(data.upvoted ? 'Added your support!' : 'Upvote removed.', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Upvote failed.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleVerify = async () => {
    if (!user) {
      showToast('Sign in (or click Citizen: Arjun) to verify.', 'info');
      return;
    }
    setBusyAction('verify');
    try {
      const { data } = await api.patch(`/issues/${issue._id}/verify`);
      setIssue(data.issue);
      if (data.user) updateUserState(data.user);
      showToast(
        data.verified
          ? `Field verification recorded! +${data.pointsAwarded} pts earned.`
          : 'Verification removed.',
        data.verified ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Verification failed.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleSimulateOverdue = async () => {
    setBusyAction('simulate');
    try {
      const { data } = await api.post(`/issues/${issue._id}/simulate-overdue`);
      setIssue(data.issue);
      showToast(data.message, 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Simulation failed.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-slate-500 gap-2">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading issue tracker...</p>
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center">
        <h2 className="text-xl font-bold text-slate-900">Issue Not Found</h2>
        <p className="text-sm text-slate-500 mt-1">
          The requested civic issue tracking record does not exist.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Map
        </Link>
      </div>
    );
  }

  const isUpvoted = user && issue.upvotes?.some((u) => (u._id || u) === user._id);
  const isVerified = user && issue.verifiedBy?.some((u) => (u._id || u) === user._id);
  const isEscalated = issue.isEscalated && issue.status !== 'Resolved';
  const sla = formatSlaRemaining(issue.slaDeadline, issue.status);
  const breakdown = getImpactBreakdown(issue);
  const st = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;
  const aiVerif = issue.aiAnalysis?.resolutionVerification;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Explore Map & Feed
        </Link>

        {/* Admin Quick Controls */}
        {user?.role === 'admin' && (
          <div className="flex items-center gap-2">
            {issue.status !== 'Resolved' && !issue.isEscalated && (
              <button
                onClick={handleSimulateOverdue}
                disabled={busyAction === 'simulate'}
                className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold hover:bg-red-100"
              >
                {busyAction === 'simulate' ? 'Jumping...' : 'Simulate 72h Overdue'}
              </button>
            )}
            <button
              onClick={() => setShowStatusModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-blue-600"
            >
              Update Status / Upload Proof
            </button>
          </div>
        )}
      </div>

      {/* Escalated Overdue Alert Banner */}
      {isEscalated && (
        <div className="rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 text-white p-4 sm:p-5 shadow-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                Escalated Overdue Alert — Past SLA Deadline
              </h3>
              <p className="text-xs text-red-100 mt-0.5">
                This complaint exceeded its resolution SLA ({sla.label}) and was automatically
                flagged and bumped to <strong>{issue.severity}</strong> priority by the Smart
                Escalation Engine.
              </p>
            </div>
          </div>
          <span className="shrink-0 self-start sm:self-center px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold border border-white/25">
            Priority Elevated
          </span>
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header & Primary Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold tracking-wide hover:bg-blue-600 transition-colors"
                >
                  {issue.trackingId}
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-slate-300" />}
                </button>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${st.bg} ${st.text} ${st.border}`}>
                  {issue.status}
                </span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${SEVERITY_COLORS[issue.severity]}`}>
                  {issue.severity} Severity
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                  {issue.category}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                Reported {timeAgo(issue.createdAt)}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
              {issue.title}
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed">{issue.description}</p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <MapPin className="w-4 h-4 text-blue-600" />
                {issue.location?.address}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                Reporter: <strong className="text-slate-700">{issue.reportedBy?.name || 'Citizen'}</strong>
              </span>
            </div>

            {/* Citizen Actions */}
            <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-100">
              <button
                onClick={handleUpvote}
                disabled={busyAction === 'upvote'}
                className={`flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                  isUpvoted
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                {isUpvoted ? 'Supported' : "I'm Affected Too"} ({issue.upvotes?.length || 0})
              </button>

              <button
                onClick={handleVerify}
                disabled={busyAction === 'verify'}
                className={`flex-1 min-w-[190px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold border transition-all ${
                  isVerified
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isVerified
                  ? 'You Verified This (+10 pts)'
                  : issue.status === 'Resolved'
                    ? 'Verify Fix (+10 pts)'
                    : 'Verify This Issue (+10 pts)'}
              </button>
            </div>
          </div>

          {/* Before & After Proof + AI Resolution Verification */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {issue.resolvedImageUrl ? 'Before & After Resolution Proof' : 'Reported Evidence Photo'}
              </h2>
              {issue.aiAnalysis?.confidence > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Intake: {issue.aiAnalysis.detectedLabel} ({issue.aiAnalysis.confidence}%)
                </span>
              )}
            </div>

            {issue.resolvedImageUrl ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 h-60">
                  <img src={getMediaUrl(issue.imageUrl)} alt="Before repair" className="w-full h-full object-cover" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-bold">
                    BEFORE · Reported
                  </span>
                </div>
                <div className="relative rounded-2xl overflow-hidden bg-slate-100 border-2 border-emerald-400 h-60">
                  <img src={getMediaUrl(issue.resolvedImageUrl)} alt="After repair" className="w-full h-full object-cover" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                    AFTER · Proof of Fix
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 h-72">
                <img src={getMediaUrl(issue.imageUrl)} alt={issue.title} className="w-full h-full object-cover" />
              </div>
            )}

            {/* AI Resolution Verification Badge */}
            {aiVerif && aiVerif.isFixed !== null && (
              <div
                className={`rounded-2xl p-4 border flex items-start gap-3 ${
                  aiVerif.isFixed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    aiVerif.isFixed ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold">
                      {aiVerif.isFixed
                        ? `AI Verified Fix: ${aiVerif.confidence}% Confidence`
                        : `AI Verification Flagged (${aiVerif.confidence}% Confidence)`}
                    </h4>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/80 border border-current/20">
                      Before/After Vision Audit
                    </span>
                  </div>
                  <p className="text-xs opacity-90 mt-1">{aiVerif.summary}</p>
                </div>
              </div>
            )}
          </div>

          {/* Status Timeline */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Resolution Timeline</h2>
            <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5">
              {[...(issue.statusHistory || [])].reverse().map((entry, idx) => {
                const dotColor =
                  entry.status === 'Escalated'
                    ? 'bg-red-500 ring-red-100'
                    : entry.status === 'Resolved'
                      ? 'bg-emerald-500 ring-emerald-100'
                      : entry.status === 'In Progress'
                        ? 'bg-amber-500 ring-amber-100'
                        : 'bg-blue-600 ring-blue-100';
                return (
                  <li key={idx} className="ml-6">
                    <span
                      className={`absolute -left-[9px] w-4 h-4 rounded-full ring-4 ${dotColor}`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{entry.status}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(entry.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{entry.note}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Right Sidebar: Community Impact Score & SLA */}
        <aside className="space-y-5">
          {/* Community Impact Score Card */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-900 text-white rounded-3xl p-5 shadow-elevated space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-200 flex items-center gap-1.5">
                <Users className="w-4 h-4" /> Community Impact Score
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/10">Live</span>
            </div>

            <div>
              <p className="text-4xl font-extrabold">{breakdown.total}</p>
              <p className="text-xs text-slate-300 mt-1">
                Estimated <strong className="text-white">~{breakdown.total} residents</strong> affected
                by this civic hazard.
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-white/15 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Base Severity ({issue.severity})</span>
                <span className="font-bold">+{breakdown.base}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Upvotes ({issue.upvotes?.length || 0} × 12)</span>
                <span className="font-bold">+{breakdown.upvotesPts}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">
                  Verifications ({issue.verifiedBy?.length || 0} × 20)
                </span>
                <span className="font-bold">+{breakdown.verifiedPts}</span>
              </div>
              {breakdown.nearbyDuplicatesBonus > 0 && (
                <div className="flex items-center justify-between text-amber-300">
                  <span>Nearby Cluster Reports</span>
                  <span className="font-bold">+{breakdown.nearbyDuplicatesBonus}</span>
                </div>
              )}
              {breakdown.escalationBonus > 0 && (
                <div className="flex items-center justify-between text-red-300">
                  <span>SLA Escalation Boost</span>
                  <span className="font-bold">+{breakdown.escalationBonus}</span>
                </div>
              )}
            </div>
          </div>

          {/* SLA Deadline Card */}
          <div
            className={`rounded-2xl p-5 border shadow-soft space-y-2 ${
              isEscalated
                ? 'bg-red-50 border-red-200'
                : issue.status === 'Resolved'
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
              <Clock className={`w-4 h-4 ${isEscalated ? 'text-red-600' : 'text-blue-600'}`} />
              SLA Resolution Target
            </div>
            <p
              className={`text-lg font-extrabold ${
                isEscalated
                  ? 'text-red-700'
                  : issue.status === 'Resolved'
                    ? 'text-emerald-700'
                    : 'text-slate-900'
              }`}
            >
              {sla.label}
            </p>
            <p className="text-xs text-slate-600">
              Target deadline:{' '}
              <strong>{new Date(issue.slaDeadline).toLocaleString()}</strong>
            </p>
          </div>

          {/* Field Verifiers */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-soft space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Verified By ({issue.verifiedBy?.length || 0})
            </h3>
            {issue.verifiedBy && issue.verifiedBy.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {issue.verifiedBy.map((v, i) => (
                  <span
                    key={v._id || i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {v.name || 'Verified Citizen'}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No field verifications yet. Be the first to verify and earn <strong>+10 pts</strong>!
              </p>
            )}
          </div>
        </aside>
      </div>

      {showStatusModal && (
        <StatusModal
          issue={issue}
          onClose={() => setShowStatusModal(false)}
          onUpdated={(data) => {
            setIssue(data.issue);
            showToast(
              `Status updated to ${data.issue.status}${
                data.reporterBonusAwarded ? ` · Reporter earned +${data.reporterBonusAwarded} pts!` : ''
              }`,
              'success'
            );
          }}
        />
      )}
    </div>
  );
}

