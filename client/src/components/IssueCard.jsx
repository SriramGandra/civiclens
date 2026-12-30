import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ThumbsUp,
  CheckCircle2,
  MapPin,
  Clock,
  Users,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { STATUS_COLORS, SEVERITY_COLORS, timeAgo, formatSlaRemaining } from '../utils/format';
import { getMediaUrl } from '../api';

export default function IssueCard({ issue, currentUserId, onUpvote, onVerify }) {
  const isUpvoted = currentUserId && issue.upvotes?.some((u) => (u._id || u) === currentUserId);
  const isVerified = currentUserId && issue.verifiedBy?.some((u) => (u._id || u) === currentUserId);
  const isEscalated = issue.isEscalated && issue.status !== 'Resolved';
  const sla = formatSlaRemaining(issue.slaDeadline, issue.status);
  const st = STATUS_COLORS[issue.status] || STATUS_COLORS.Open;

  return (
    <article
      className={`group bg-white rounded-2xl border overflow-hidden transition-all hover:shadow-elevated flex flex-col ${
        isEscalated ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-200/90 shadow-soft'
      }`}
    >
      {/* Image Header */}
      <Link to={`/issues/${issue._id}`} className="relative block h-44 bg-slate-100 overflow-hidden">
        <img
          src={getMediaUrl(issue.imageUrl)}
          alt={issue.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-bold tracking-wide">
            {issue.trackingId}
          </span>
          {isEscalated && (
            <span className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm animate-pulse">
              <AlertTriangle className="w-3 h-3" /> Escalated Overdue
            </span>
          )}
        </div>

        {/* AI Fix badge if verified */}
        {issue.aiAnalysis?.resolutionVerification?.isFixed && (
          <div className="absolute top-3 right-3 px-2 py-1 rounded-lg bg-emerald-600/95 text-white text-[10px] font-bold flex items-center gap-1 shadow">
            <Sparkles className="w-3 h-3" /> AI Fix {issue.aiAnalysis.resolutionVerification.confidence}%
          </div>
        )}

        {/* Bottom impact pill */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
          <span className="flex items-center gap-1 text-xs font-semibold bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-full">
            <Users className="w-3.5 h-3.5 text-amber-300" />
            ~{issue.communityImpactScore} Impact
          </span>
          <span className="text-[11px] font-medium bg-black/45 backdrop-blur-sm px-2 py-0.5 rounded-full">
            {timeAgo(issue.createdAt)}
          </span>
        </div>
      </Link>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${st.bg} ${st.text} ${st.border}`}>
              {issue.status}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${SEVERITY_COLORS[issue.severity]}`}>
              {issue.severity}
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-500">{issue.category}</span>
        </div>

        <Link to={`/issues/${issue._id}`} className="group/title">
          <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 group-hover/title:text-blue-600 transition-colors flex items-start justify-between gap-1">
            <span>{issue.title}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0 text-slate-300 group-hover/title:text-blue-600 transition-colors" />
          </h3>
        </Link>

        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{issue.description}</p>

        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 gap-2">
          <span className="flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{issue.location?.address}</span>
          </span>
          <span
            className={`shrink-0 flex items-center gap-1 font-semibold ${
              sla.overdue ? 'text-red-600' : issue.status === 'Resolved' ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            <Clock className="w-3 h-3" />
            {sla.label}
          </span>
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpvote?.(issue._id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              isUpvoted
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            {issue.upvotes?.length || 0} Affected
          </button>

          <button
            type="button"
            onClick={() => onVerify?.(issue._id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              isVerified
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isVerified ? 'Verified' : 'Verify (+10)'}
          </button>
        </div>
      </div>
    </article>
  );
}

