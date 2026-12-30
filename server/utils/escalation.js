const Issue = require('../models/Issue');
const { bumpSeverity, recalculateAndSaveImpact } = require('./issueHelpers');

let isEscalationRunning = false;

/**
 * Flags any Open or In Progress issue past its slaDeadline as escalated,
 * bumps severity by one tier, recalculates communityImpactScore, and logs statusHistory.
 */
const runSmartEscalationCheck = async () => {
  if (isEscalationRunning) return { escalatedCount: 0, escalatedIds: [] };
  isEscalationRunning = true;

  try {
    const now = new Date();
    const overdueIssues = await Issue.find({
      status: { $in: ['Open', 'In Progress'] },
      isEscalated: false,
      slaDeadline: { $lt: now },
    });

    const escalatedIds = [];
    for (const issue of overdueIssues) {
      const previousSeverity = issue.severity;
      const bumped = bumpSeverity(previousSeverity);
      issue.isEscalated = true;
      issue.escalatedAt = now;
      issue.severity = bumped;

      const overdueHours = Math.max(
        1,
        Math.round((now.getTime() - new Date(issue.slaDeadline).getTime()) / (1000 * 60 * 60))
      );

      issue.statusHistory.push({
        status: 'Escalated',
        updatedAt: now,
        note: `Auto-escalated by Smart Escalation Engine (${overdueHours}h past SLA deadline). Priority adjusted from ${previousSeverity} to ${bumped}.`,
      });

      await recalculateAndSaveImpact(issue);
      await issue.save();
      escalatedIds.push(issue.trackingId);
    }

    if (escalatedIds.length > 0) {
      console.log(
        `[SmartEscalation] Auto-escalated ${escalatedIds.length} overdue issue(s): ${escalatedIds.join(', ')}`
      );
    }

    return { escalatedCount: escalatedIds.length, escalatedIds };
  } catch (err) {
    console.error('[SmartEscalation] Error:', err.message);
    return { escalatedCount: 0, escalatedIds: [] };
  } finally {
    isEscalationRunning = false;
  }
};

module.exports = { runSmartEscalationCheck };

