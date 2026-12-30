const Issue = require('../models/Issue');
const { haversineDistanceMeters } = require('./geo');

const SEVERITY_WEIGHT = {
  Low: 15,
  Medium: 30,
  High: 50,
  Critical: 75,
};

const SLA_HOURS = {
  Critical: 24,
  High: 48,
  Medium: 72,
  Low: 72,
};

const SEVERITY_RANK = ['Low', 'Medium', 'High', 'Critical'];

const bumpSeverity = (severity) => {
  const idx = SEVERITY_RANK.indexOf(severity);
  if (idx === -1) return 'High';
  return SEVERITY_RANK[Math.min(idx + 1, SEVERITY_RANK.length - 1)];
};

const computeSlaDeadline = (severity, fromDate = new Date()) => {
  const hours = SLA_HOURS[severity] || 72;
  return new Date(fromDate.getTime() + hours * 60 * 60 * 1000);
};

const computeImpactScore = ({
  severity = 'Medium',
  upvotesCount = 0,
  verificationsCount = 0,
  nearbyDuplicatesCount = 0,
  isEscalated = false,
}) => {
  const base = SEVERITY_WEIGHT[severity] || 30;
  const escalationBonus = isEscalated ? 25 : 0;
  const duplicateBonus = nearbyDuplicatesCount * 15;
  return base + upvotesCount * 12 + verificationsCount * 20 + duplicateBonus + escalationBonus;
};

const countNearbyDuplicates = async (issue) => {
  if (!issue?.location) return 0;
  const candidates = await Issue.find({
    _id: { $ne: issue._id },
    category: issue.category,
    status: { $ne: 'Resolved' },
  }).select('location');

  let count = 0;
  for (const c of candidates) {
    const dist = haversineDistanceMeters(
      issue.location.lat,
      issue.location.lng,
      c.location.lat,
      c.location.lng
    );
    if (dist <= 250) count += 1;
  }
  return count;
};

const recalculateAndSaveImpact = async (issue) => {
  const nearbyDuplicatesCount = await countNearbyDuplicates(issue);
  issue.communityImpactScore = computeImpactScore({
    severity: issue.severity,
    upvotesCount: issue.upvotes.length,
    verificationsCount: issue.verifiedBy.length,
    nearbyDuplicatesCount,
    isEscalated: issue.isEscalated,
  });
  return issue;
};

const generateUniqueTrackingId = async () => {
  const year = new Date().getFullYear();
  for (let i = 0; i < 15; i += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const trackingId = `CL-${year}-${num}`;
    const exists = await Issue.exists({ trackingId });
    if (!exists) return trackingId;
  }
  return `CL-${year}-${Date.now().toString().slice(-5)}`;
};

const applyBadgeMilestones = (user) => {
  const badges = new Set(user.badges || []);
  if (user.reportsCount >= 1) badges.add('First Reporter');
  if (user.reportsCount >= 3) badges.add('Neighborhood Watch');
  if (user.reportsCount >= 5) badges.add('Civic Sentinel');
  if (user.verificationsCount >= 1) badges.add('Community Verifier');
  if (user.verificationsCount >= 3) badges.add('Field Auditor');
  if (user.points >= 100) badges.add('City Champion');
  user.badges = Array.from(badges);
};

module.exports = {
  SEVERITY_WEIGHT,
  SLA_HOURS,
  bumpSeverity,
  computeSlaDeadline,
  computeImpactScore,
  recalculateAndSaveImpact,
  generateUniqueTrackingId,
  applyBadgeMilestones,
};

