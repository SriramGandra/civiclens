const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { generateToken, protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: 'citizen', // Never allow self-registration as admin
      points: 0,
      reportsCount: 0,
      verificationsCount: 0,
      badges: [],
    });

    const token = generateToken(user._id);
    return res.status(201).json({
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
});

// POST /api/auth/register-official (protected by server-side GHMC_ADMIN_CODE)
router.post('/register-official', async (req, res) => {
  try {
    const { name, email, password, adminCode, ward = '' } = req.body;
    if (!name || !email || !password || !adminCode) {
      return res.status(400).json({
        message: 'Name, email, password, and GHMC Official Passcode are required.',
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const expectedCode = (process.env.GHMC_ADMIN_CODE || '').trim();
    if (!expectedCode || String(adminCode).trim() !== expectedCode) {
      return res.status(403).json({ message: 'Invalid GHMC Official Passcode.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const badges = ['GHMC Officer'];
    if (ward.trim()) badges.push(ward.trim());

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: 'admin',
      points: 0,
      reportsCount: 0,
      verificationsCount: 0,
      badges,
    });

    const token = generateToken(user._id);
    return res.status(201).json({
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    console.error('[Auth] Official register error:', err);
    return res.status(500).json({ message: 'Official registration failed. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = generateToken(user._id);
    return res.json({
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ message: 'Login failed. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  return res.json({ user: req.user });
});

module.exports = router;

