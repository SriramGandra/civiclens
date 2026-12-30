const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const Issue = require('../models/Issue');
const User = require('../models/User');
const { protect, adminOnly } = require('../middleware/auth');
const { upload, uploadsDir } = require('../middleware/upload');
const { haversineDistanceMeters } = require('../utils/geo');
const {
  computeSlaDeadline,
  computeImpactScore,
  recalculateAndSaveImpact,
  generateUniqueTrackingId,
  applyBadgeMilestones,
} = require('../utils/issueHelpers');
const { runSmartEscalationCheck } = require('../utils/escalation');
const { verifyResolutionImages } = require('../utils/ai');

const router = express.Router();

const populateIssue = (query) =>
  query
    .populate('reportedBy', 'name email points badges')
    .populate('verifiedBy', 'name');

// GET /api/issues/stats/summary
router.get('/stats/summary', async (_req, res) => {
  try {
    await runSmartEscalationCheck();

    const issues = await Issue.find().select(
      'category severity status isEscalated communityImpactScore location upvotes verifiedBy createdAt'
    );

    const total = issues.length;
    const open = issues.filter((i) => i.status === 'Open').length;
    const inProgress = issues.filter((i) => i.status === 'In Progress').length;
    const resolved = issues.filter((i) => i.status === 'Resolved').length;
    const unresolved = open + inProgress;
    const escalated = issues.filter((i) => i.isEscalated && i.status !== 'Resolved').length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const totalImpact = issues.reduce((acc, i) => acc + (i.communityImpactScore || 0), 0);

    const categoryBreakdown = {};
    const severityBreakdown = {};
    for (const i of issues) {
      categoryBreakdown[i.category] = (categoryBreakdown[i.category] || 0) + 1;
      severityBreakdown[i.severity] = (severityBreakdown[i.severity] || 0) + 1;
    }

    // Heatmap intensity points: [lat, lng, intensity] for unresolved issues
    const maxImpact = Math.max(
      ...issues.filter((i) => i.status !== 'Resolved').map((i) => i.communityImpactScore || 10),
      100
    );

    const heatmapPoints = issues
      .filter((i) => i.status !== 'Resolved')
      .map((i) => {
        const baseIntensity = (i.communityImpactScore || 20) / maxImpact;
        const escalationBoost = i.isEscalated ? 0.35 : 0;
        const intensity = Math.min(1, Math.max(0.35, Number((baseIntensity + escalationBoost).toFixed(2))));
        return [i.location.lat, i.location.lng, intensity];
      });

    return res.json({
      kpis: {
        total,
        open,
        inProgress,
        resolved,
        unresolved,
        escalated,
        resolutionRate,
        totalImpact,
      },
      categoryBreakdown,
      severityBreakdown,
      heatmapPoints,
    });
  } catch (err) {
    console.error('[Issues] Stats summary error:', err);
    return res.status(500).json({ message: 'Failed to load civic statistics.' });
  }
});

// GET /api/issues/nearby?lat=...&lng=...&category=...&radius=100
router.get('/nearby', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const category = req.query.category || '';
    const radius = Math.min(5000, Math.max(25, Number(req.query.radius) || 100));

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ message: 'Valid lat and lng query parameters are required.' });
    }

    const filter = { status: { $ne: 'Resolved' } };
    if (category) filter.category = category;

    const candidates = await populateIssue(Issue.find(filter));
    const nearby = candidates
      .map((issue) => ({
        issue,
        distanceMeters: Math.round(
          haversineDistanceMeters(lat, lng, issue.location.lat, issue.location.lng)
        ),
      }))
      .filter((item) => item.distanceMeters <= radius)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .map(({ issue, distanceMeters }) => ({
        ...issue.toObject(),
        distanceMeters,
      }));

    return res.json({ nearby, radius });
  } catch (err) {
    console.error('[Issues] Nearby error:', err);
    return res.status(500).json({ message: 'Failed to check nearby duplicate issues.' });
  }
});

// GET /api/issues
router.get('/', async (req, res) => {
  try {
    await runSmartEscalationCheck();

    const { status, category, severity, escalated, search, sort = 'priority' } = req.query;
    const filter = {};

    if (status && status !== 'All') filter.status = status;
    if (category && category !== 'All') filter.category = category;
    if (severity && severity !== 'All') filter.severity = severity;
    if (escalated === 'true') filter.isEscalated = true;

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: rx },
        { description: rx },
        { trackingId: rx },
        { 'location.address': rx },
        { category: rx },
      ];
    }

    let issues = await populateIssue(Issue.find(filter));

    // Smart prioritization sorting
    switch (sort) {
      case 'escalated':
        issues.sort((a, b) => {
          const aEsc = a.isEscalated && a.status !== 'Resolved' ? 1 : 0;
          const bEsc = b.isEscalated && b.status !== 'Resolved' ? 1 : 0;
          if (bEsc !== aEsc) return bEsc - aEsc;
          return (b.communityImpactScore || 0) - (a.communityImpactScore || 0);
        });
        break;
      case 'recent':
        issues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case 'upvoted':
        issues.sort((a, b) => (b.upvotes?.length || 0) - (a.upvotes?.length || 0));
        break;
      case 'priority':
      default:
        issues.sort((a, b) => {
          const aResolved = a.status === 'Resolved' ? 1 : 0;
          const bResolved = b.status === 'Resolved' ? 1 : 0;
          if (aResolved !== bResolved) return aResolved - bResolved;
          if (b.isEscalated !== a.isEscalated) return (b.isEscalated ? 1 : 0) - (a.isEscalated ? 1 : 0);
          return (b.communityImpactScore || 0) - (a.communityImpactScore || 0);
        });
        break;
    }

    return res.json({ issues });
  } catch (err) {
    console.error('[Issues] List error:', err);
    return res.status(500).json({ message: 'Failed to load civic issues.' });
  }
});

// GET /api/issues/:id (supports ObjectId OR trackingId)
router.get('/:id', async (req, res) => {
  try {
    await runSmartEscalationCheck();
    const { id } = req.params;

    let query;
    if (mongoose.Types.ObjectId.isValid(id)) {
      query = Issue.findById(id);
    } else {
      query = Issue.findOne({ trackingId: id.toUpperCase() });
    }

    const issue = await populateIssue(query);
    if (!issue) {
      return res.status(404).json({ message: 'Civic issue not found.' });
    }

    return res.json({ issue });
  } catch (err) {
    console.error('[Issues] Get detail error:', err);
    return res.status(500).json({ message: 'Failed to load issue details.' });
  }
});

// POST /api/issues
router.post('/', protect, upload.single('image'), async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      severity = 'Medium',
      lat,
      lng,
      address,
      imageUrl: providedImageUrl,
      detectedLabel = '',
      confidence = 0,
    } = req.body;

    const finalImageUrl = req.file ? `/uploads/${req.file.filename}` : providedImageUrl;

    if (!title || !description || !category || !finalImageUrl) {
      return res.status(400).json({
        message: 'Title, description, category, and photo are required.',
      });
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng) || !address) {
      return res.status(400).json({
        message: 'Valid GPS coordinates (lat, lng) and address are required.',
      });
    }

    const trackingId = await generateUniqueTrackingId();
    const now = new Date();
    const slaDeadline = computeSlaDeadline(severity, now);
    const initialImpact = computeImpactScore({
      severity,
      upvotesCount: 1, // reporter counts as first affected citizen
      verificationsCount: 0,
      nearbyDuplicatesCount: 0,
      isEscalated: false,
    });

    const issue = await Issue.create({
      trackingId,
      title: title.trim(),
      description: description.trim(),
      category,
      severity,
      status: 'Open',
      imageUrl: finalImageUrl,
      location: {
        lat: parsedLat,
        lng: parsedLng,
        address: address.trim(),
      },
      reportedBy: req.user._id,
      upvotes: [req.user._id],
      verifiedBy: [],
      communityImpactScore: initialImpact,
      isEscalated: false,
      slaDeadline,
      aiAnalysis: {
        detectedLabel: detectedLabel || category,
        confidence: Number(confidence) || 0,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: now,
          note: `Issue submitted by ${req.user.name} and assigned tracking ID ${trackingId}. SLA deadline set to ${slaDeadline.toLocaleDateString()}.`,
        },
      ],
      createdAt: now,
    });

    await recalculateAndSaveImpact(issue);
    await issue.save();

    // Award +15 points to reporting citizen & update badges
    const user = await User.findById(req.user._id);
    if (user) {
      user.points += 15;
      user.reportsCount += 1;
      applyBadgeMilestones(user);
      await user.save();
    }

    const populated = await populateIssue(Issue.findById(issue._id));
    return res.status(201).json({
      issue: populated,
      pointsAwarded: 15,
      user: user ? user.toJSON() : undefined,
    });
  } catch (err) {
    console.error('[Issues] Create error:', err);
    return res.status(500).json({ message: err.message || 'Failed to submit civic issue.' });
  }
});

// PATCH /api/issues/:id/upvote
router.patch('/:id/upvote', protect, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found.' });

    const userIdStr = req.user._id.toString();
    const alreadyUpvoted = issue.upvotes.some((u) => u.toString() === userIdStr);

    if (alreadyUpvoted) {
      issue.upvotes = issue.upvotes.filter((u) => u.toString() !== userIdStr);
    } else {
      issue.upvotes.push(req.user._id);
    }

    await recalculateAndSaveImpact(issue);
    await issue.save();

    const populated = await populateIssue(Issue.findById(issue._id));
    return res.json({
      issue: populated,
      upvoted: !alreadyUpvoted,
    });
  } catch (err) {
    console.error('[Issues] Upvote error:', err);
    return res.status(500).json({ message: 'Failed to toggle upvote.' });
  }
});

// PATCH /api/issues/:id/verify
router.patch('/:id/verify', protect, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found.' });

    const userIdStr = req.user._id.toString();
    const alreadyVerified = issue.verifiedBy.some((u) => u.toString() === userIdStr);

    const user = await User.findById(req.user._id);
    let pointsAwarded = 0;

    if (alreadyVerified) {
      issue.verifiedBy = issue.verifiedBy.filter((u) => u.toString() !== userIdStr);
      if (user) {
        user.points = Math.max(0, user.points - 10);
        user.verificationsCount = Math.max(0, user.verificationsCount - 1);
        await user.save();
      }
    } else {
      issue.verifiedBy.push(req.user._id);
      pointsAwarded = 10;
      const actionNote =
        issue.status === 'Resolved'
          ? `${req.user.name} verified the completed repair on-site.`
          : `${req.user.name} field-verified that this hazard exists.`;

      issue.statusHistory.push({
        status: issue.status,
        updatedAt: new Date(),
        note: actionNote,
      });

      if (user) {
        user.points += 10;
        user.verificationsCount += 1;
        applyBadgeMilestones(user);
        await user.save();
      }
    }

    await recalculateAndSaveImpact(issue);
    await issue.save();

    const populated = await populateIssue(Issue.findById(issue._id));
    return res.json({
      issue: populated,
      verified: !alreadyVerified,
      pointsAwarded,
      user: user ? user.toJSON() : undefined,
    });
  } catch (err) {
    console.error('[Issues] Verify error:', err);
    return res.status(500).json({ message: 'Failed to toggle verification.' });
  }
});

// PATCH /api/issues/:id/status (Admin only)
router.patch('/:id/status', protect, adminOnly, upload.single('resolvedImage'), async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found.' });

    const { status, note = '', resolvedImageUrl: bodyResolvedUrl } = req.body;
    const validStatuses = ['Open', 'In Progress', 'Resolved'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const previousStatus = issue.status;
    if (status) {
      issue.status = status;
    }

    const finalResolvedUrl = req.file ? `/uploads/${req.file.filename}` : bodyResolvedUrl || '';
    let aiVerificationResult = null;

    if (finalResolvedUrl) {
      issue.resolvedImageUrl = finalResolvedUrl;
      const originalLocal = path.join(uploadsDir, path.basename(issue.imageUrl || ''));
      const resolvedLocal = req.file
        ? req.file.path
        : path.join(uploadsDir, path.basename(finalResolvedUrl));

      aiVerificationResult = await verifyResolutionImages({
        originalPath: originalLocal,
        resolvedPath: resolvedLocal,
        category: issue.category,
        title: issue.title,
      });

      issue.aiAnalysis = issue.aiAnalysis || {};
      issue.aiAnalysis.resolutionVerification = {
        isFixed: aiVerificationResult.isFixed,
        confidence: aiVerificationResult.confidence,
        summary: aiVerificationResult.summary,
      };
    }

    if (issue.status === 'Resolved') {
      issue.isEscalated = false;
    }

    const historyNote =
      note.trim() ||
      (aiVerificationResult
        ? `Status updated to ${issue.status} with proof-of-fix photo. AI Verification: ${aiVerificationResult.isFixed ? 'Verified Fix' : 'Needs Review'} (${aiVerificationResult.confidence}% confidence).`
        : `Status updated from ${previousStatus} to ${issue.status} by ${req.user.name}.`);

    issue.statusHistory.push({
      status: issue.status,
      updatedAt: new Date(),
      note: historyNote,
    });

    await recalculateAndSaveImpact(issue);
    await issue.save();

    // Award +30 points to original reporter when transitioning to Resolved
    let reporterBonusAwarded = 0;
    if (previousStatus !== 'Resolved' && issue.status === 'Resolved') {
      const reporter = await User.findById(issue.reportedBy);
      if (reporter) {
        reporter.points += 30;
        applyBadgeMilestones(reporter);
        await reporter.save();
        reporterBonusAwarded = 30;
      }
    }

    const populated = await populateIssue(Issue.findById(issue._id));
    return res.json({
      issue: populated,
      resolutionVerification: aiVerificationResult,
      reporterBonusAwarded,
    });
  } catch (err) {
    console.error('[Issues] Status update error:', err);
    return res.status(500).json({ message: 'Failed to update issue status.' });
  }
});

// POST /api/issues/:id/simulate-overdue (Admin only - 72h Time-Jump demo button)
router.post('/:id/simulate-overdue', protect, adminOnly, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found.' });

    if (issue.status === 'Resolved') {
      return res.status(400).json({ message: 'Cannot simulate overdue on an already resolved issue.' });
    }

    // Jump SLA deadline 72 hours into the past and run the Smart Escalation Engine
    issue.slaDeadline = new Date(Date.now() - 72 * 60 * 60 * 1000);
    issue.isEscalated = false;
    issue.escalatedAt = null;
    await issue.save();

    await runSmartEscalationCheck();

    const populated = await populateIssue(Issue.findById(issue._id));
    return res.json({
      issue: populated,
      message: `${populated.trackingId} jumped 72h past SLA and was auto-escalated!`,
    });
  } catch (err) {
    console.error('[Issues] Simulate overdue error:', err);
    return res.status(500).json({ message: 'Failed to simulate overdue escalation.' });
  }
});

module.exports = router;

