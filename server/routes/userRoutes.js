const express = require('express');
const User = require('../models/User');

const router = express.Router();

// GET /api/users/leaderboard
router.get('/leaderboard', async (_req, res) => {
  try {
    const leaders = await User.find({ role: 'citizen' })
      .sort({ points: -1, verificationsCount: -1, reportsCount: -1, createdAt: 1 })
      .select('name email role points reportsCount verificationsCount badges createdAt')
      .limit(50);

    return res.json({
      leaderboard: leaders.map((u, idx) => ({
        rank: idx + 1,
        _id: u._id,
        name: u.name,
        email: u.email,
        points: u.points,
        reportsCount: u.reportsCount,
        verificationsCount: u.verificationsCount,
        badges: u.badges,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    console.error('[Users] Leaderboard error:', err);
    return res.status(500).json({ message: 'Failed to fetch leaderboard.' });
  }
});

module.exports = router;

