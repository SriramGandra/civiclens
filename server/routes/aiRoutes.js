const express = require('express');
const path = require('path');
const Issue = require('../models/Issue');
const { upload, uploadsDir } = require('../middleware/upload');
const {
  analyzeIssueImage,
  verifyResolutionImages,
  chatWithCivicAssistant,
} = require('../utils/ai');
const { computeBlindSpotsData } = require('../utils/blindSpots');

const router = express.Router();

const toLocalUploadPath = (urlOrFilename) => {
  if (!urlOrFilename) return null;
  const filename = path.basename(urlOrFilename);
  return path.join(uploadsDir, filename);
};

// POST /api/ai/analyze
router.post('/analyze', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload an image for AI analysis.' });
    }

    const descriptionHint = req.body.description || req.body.hint || '';
    const analysis = await analyzeIssueImage({
      filePath: req.file.path,
      originalName: req.file.originalname,
      descriptionHint,
    });

    return res.json({
      imageUrl: `/uploads/${req.file.filename}`,
      analysis,
    });
  } catch (err) {
    console.error('[AI] Analyze error:', err);
    return res.status(500).json({ message: 'AI image analysis failed.' });
  }
});

// POST /api/ai/verify-resolution
router.post(
  '/verify-resolution',
  upload.fields([
    { name: 'resolvedImage', maxCount: 1 },
    { name: 'originalImage', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const resolvedFile = req.files?.resolvedImage?.[0];
      const originalFile = req.files?.originalImage?.[0];
      const { issueId, resolvedImageUrl, originalImageUrl } = req.body;

      let issue = null;
      if (issueId) {
        issue = await Issue.findById(issueId);
      }

      const finalResolvedUrl = resolvedFile
        ? `/uploads/${resolvedFile.filename}`
        : resolvedImageUrl || issue?.resolvedImageUrl || '';

      const finalOriginalUrl = originalFile
        ? `/uploads/${originalFile.filename}`
        : originalImageUrl || issue?.imageUrl || '';

      if (!finalResolvedUrl) {
        return res.status(400).json({ message: 'Proof-of-fix image is required.' });
      }

      const verification = await verifyResolutionImages({
        originalPath: toLocalUploadPath(finalOriginalUrl),
        resolvedPath: resolvedFile ? resolvedFile.path : toLocalUploadPath(finalResolvedUrl),
        category: issue?.category || req.body.category || 'Civic Issue',
        title: issue?.title || req.body.title || '',
      });

      if (issue) {
        issue.resolvedImageUrl = finalResolvedUrl;
        issue.aiAnalysis = issue.aiAnalysis || {};
        issue.aiAnalysis.resolutionVerification = {
          isFixed: verification.isFixed,
          confidence: verification.confidence,
          summary: verification.summary,
        };
        await issue.save();
      }

      return res.json({
        resolvedImageUrl: finalResolvedUrl,
        resolutionVerification: verification,
      });
    } catch (err) {
      console.error('[AI] Verify resolution error:', err);
      return res.status(500).json({ message: 'AI resolution verification failed.' });
    }
  }
);

// GET /api/ai/blind-spots
router.get('/blind-spots', async (req, res) => {
  try {
    const refreshAi = req.query.refresh === 'true';
    const data = await computeBlindSpotsData({ refreshAi });
    return res.json(data);
  } catch (err) {
    console.error('[AI] Blind spots error:', err);
    return res.status(500).json({ message: 'Failed to analyze civic blind spots.' });
  }
});

// POST /api/ai/chat
router.post('/chat', async (req, res) => {
  try {
    const { message, userLocation, history } = req.body;
    const result = await chatWithCivicAssistant({ message, userLocation, history });
    return res.json(result);
  } catch (err) {
    console.error('[AI] Chat error:', err);
    return res.status(500).json({ message: 'CivicLens AI Assistant is temporarily unavailable.' });
  }
});

module.exports = router;

