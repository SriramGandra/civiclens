export const STATUS_COLORS = {
  Open: {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
    hex: '#2563EB',
  },
  'In Progress': {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    hex: '#D97706',
  },
  Resolved: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    hex: '#10B981',
  },
  Escalated: {
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
    dot: 'bg-red-500',
    hex: '#EF4444',
  },
};

export const SEVERITY_COLORS = {
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
};

export const CATEGORIES = [
  'Pothole',
  'Garbage & Waste',
  'Streetlight',
  'Drainage & Water',
  'Other',
];

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const SEVERITY_BASE_WEIGHT = {
  Low: 15,
  Medium: 30,
  High: 50,
  Critical: 75,
};

export const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
};

export const formatSlaRemaining = (slaDeadline, status) => {
  if (status === 'Resolved') return { label: 'Completed', overdue: false };
  if (!slaDeadline) return { label: 'N/A', overdue: false };
  const diffMs = new Date(slaDeadline).getTime() - Date.now();
  const absHrs = Math.round(Math.abs(diffMs) / (1000 * 60 * 60));
  if (diffMs < 0) {
    return {
      label: absHrs >= 24 ? `${Math.round(absHrs / 24)}d ${absHrs % 24}h overdue` : `${absHrs}h overdue`,
      overdue: true,
    };
  }
  return {
    label: absHrs >= 24 ? `${Math.round(absHrs / 24)}d ${absHrs % 24}h left` : `${absHrs}h left`,
    overdue: false,
  };
};

export const getImpactBreakdown = (issue) => {
  const base = SEVERITY_BASE_WEIGHT[issue?.severity] || 30;
  const upvotesPts = (issue?.upvotes?.length || 0) * 12;
  const verifiedPts = (issue?.verifiedBy?.length || 0) * 20;
  const escalationBonus = issue?.isEscalated ? 25 : 0;
  const total = issue?.communityImpactScore || base + upvotesPts + verifiedPts + escalationBonus;
  const nearbyDuplicatesBonus = Math.max(0, total - (base + upvotesPts + verifiedPts + escalationBonus));
  return { base, upvotesPts, verifiedPts, escalationBonus, nearbyDuplicatesBonus, total };
};

