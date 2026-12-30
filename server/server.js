const path = require('path');
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/db');
const { uploadsDir } = require('./middleware/upload');
const { runSmartEscalationCheck } = require('./utils/escalation');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const aiRoutes = require('./routes/aiRoutes');
const issueRoutes = require('./routes/issueRoutes');

const app = express();

// Middleware — allow configured CLIENT_URL(s), Vercel previews, and local dev
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.length === 0 ||
        allowedOrigins.includes(origin) ||
        /^https:\/\/.*\.vercel\.app$/.test(origin) ||
        /^http:\/\/localhost:\d+$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploads directory
app.use('/uploads', express.static(uploadsDir));

// Friendly root status route
app.get('/', (_req, res) => {
  res.json({
    service: 'CivicLens API (Hyderabad / GHMC)',
    status: 'running',
    health: '/api/health',
    issues: '/api/issues',
  });
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CivicLens API',
    timestamp: new Date().toISOString(),
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/issues', issueRoutes);

// 404 handler for API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// Global error handler (including multer errors)
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Uploaded image exceeds 8MB limit.' });
  }
  return res.status(err.status || 500).json({
    message: err.message || 'Internal server error.',
  });
});

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  await connectDB();

  // Run Smart Escalation Engine immediately on startup
  await runSmartEscalationCheck();

  // Schedule recurring Smart Escalation checks every 5 minutes via node-cron
  cron.schedule('*/5 * * * *', () => {
    runSmartEscalationCheck();
  });

  app.listen(PORT, () => {
    console.log(`[CivicLens] Server running at http://localhost:${PORT}`);
    console.log(
      `[CivicLens] AI Mode: ${
        (process.env.GEMINI_API_KEY || '').trim()
          ? 'Google Gemini Live (@google/genai)'
          : 'Smart Deterministic Fallback (set GEMINI_API_KEY in server/.env for live Gemini)'
      }`
    );
  });
};

startServer();

