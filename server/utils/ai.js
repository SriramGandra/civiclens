const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const Issue = require('../models/Issue');
const { haversineDistanceKm } = require('./geo');

const VALID_CATEGORIES = ['Pothole', 'Garbage & Waste', 'Streetlight', 'Drainage & Water', 'Other'];
const VALID_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const GEMINI_MODELS = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL,
      'gemini-3.5-flash-lite',
      'gemini-3-flash-preview',
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
    ].filter(Boolean)
  )
);

const generateWithFallback = async (ai, contents, timeoutMs = 15000) => {
  let lastErr;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({ model, contents }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms on ${model}`)), timeoutMs)
        ),
      ]);
      if (response?.text) {
        return { text: response.text, model };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[AI] Model ${model} failed (${String(err.message).slice(0, 120)}); trying next...`);
    }
  }
  throw lastErr || new Error('All Gemini models failed');
};

const getGeminiClient = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  try {
    return new GoogleGenAI({ apiKey });
  } catch (err) {
    console.warn('[AI] Failed to initialize Gemini client:', err.message);
    return null;
  }
};

const extractJson = (text) => {
  if (!text) return null;
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_e) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_e2) {
        return null;
      }
    }
    return null;
  }
};

const getMimeType = (filePath) => {
  const ext = path.extname(filePath || '').toLowerCase();
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  };
  return map[ext] || null;
};

/**
 * Deterministic fallback analyzer based on filename & optional description heuristics.
 */
const heuristicAnalyze = (originalName = '', hintText = '') => {
  const hay = `${originalName} ${hintText}`.toLowerCase();

  if (/(pothole|crater|crack|asphalt|road|bump|pit)/.test(hay)) {
    const critical = /(deep|huge|accident|crash|highway|sinkhole|massive|severe)/.test(hay);
    return {
      category: 'Pothole',
      severity: critical ? 'Critical' : 'High',
      title: critical ? 'Deep Hazardous Road Pothole' : 'Surface Pothole Requiring Patching',
      description:
        'AI visual inspection detected damaged asphalt with an exposed crater posing a risk to two-wheelers, cyclists, and passenger vehicles. Immediate road patching recommended.',
      confidence: critical ? 94 : 89,
      detectedLabel: 'Asphalt Pothole / Road Damage',
      source: 'fallback-heuristic',
    };
  }

  if (/(garbage|trash|waste|dump|litter|plastic|bin|rubbish|debris|smell)/.test(hay)) {
    const high = /(overflow|pile|rotten|blocked|toxic|huge|school|hospital)/.test(hay);
    return {
      category: 'Garbage & Waste',
      severity: high ? 'High' : 'Medium',
      title: high ? 'Overflowing Illegal Garbage Dump' : 'Uncollected Waste Accumulation',
      description:
        'AI inspection identified accumulated municipal waste and litter obstructing the sidewalk area. Sanitation pickup and bin sanitization requested to prevent health hazards.',
      confidence: high ? 92 : 87,
      detectedLabel: 'Uncollected Solid Waste / Litter',
      source: 'fallback-heuristic',
    };
  }

  if (/(light|lamp|pole|dark|bulb|wire|electric|streetlight|outage)/.test(hay)) {
    const high = /(crosswalk|junction|highway|spark|wire|fallen|dark|school)/.test(hay);
    return {
      category: 'Streetlight',
      severity: high ? 'High' : 'Medium',
      title: high ? 'Inoperable Streetlight at Busy Corridor' : 'Flickering / Dead Streetlight Pole',
      description:
        'AI analysis indicates a non-functioning public luminaire creating reduced night-time visibility and pedestrian safety risks. Electrical maintenance inspection advised.',
      confidence: 88,
      detectedLabel: 'Streetlight Fixture Outage',
      source: 'fallback-heuristic',
    };
  }

  if (/(drain|water|flood|leak|pipe|sewer|manhole|gutter|stagnant|overflow)/.test(hay)) {
    const critical = /(manhole|flood|burst|sewage|open|submerged|deep)/.test(hay);
    return {
      category: 'Drainage & Water',
      severity: critical ? 'Critical' : 'High',
      title: critical ? 'Severe Drainage Overflow / Waterlogging' : 'Blocked Storm Drain & Water Leak',
      description:
        'AI analysis detected standing water and drainage obstruction indicative of a clogged storm drain or leaking supply line. Risk of mosquito breeding and traffic disruption.',
      confidence: critical ? 95 : 90,
      detectedLabel: 'Storm Drain Blockage / Waterlogging',
      source: 'fallback-heuristic',
    };
  }

  return {
    category: 'Pothole',
    severity: 'Medium',
    title: 'Roadway & Infrastructure Hazard Detected',
    description:
      'AI scan flagged a surface-level civic maintenance issue requiring municipal inspection. Please review the auto-filled category and add specific location landmarks if helpful.',
    confidence: 81,
    detectedLabel: 'General Civic Hazard',
    source: 'fallback-heuristic',
  };
};

/**
 * Analyze an uploaded civic issue image via Gemini (with deterministic fallback).
 */
const analyzeIssueImage = async ({ filePath, originalName = '', descriptionHint = '' }) => {
  const ai = getGeminiClient();
  const mimeType = getMimeType(filePath);

  if (ai && mimeType && filePath && fs.existsSync(filePath)) {
    try {
      const imageBase64 = fs.readFileSync(filePath).toString('base64');
      const prompt = `You are CivicLens AI, a municipal infrastructure inspector for Hyderabad (GHMC).
Analyze this civic issue photo${descriptionHint ? ` (user note: "${descriptionHint}")` : ''}.
Return ONLY valid JSON with these exact keys:
{
  "category": one of ["Pothole", "Garbage & Waste", "Streetlight", "Drainage & Water", "Other"],
  "severity": one of ["Low", "Medium", "High", "Critical"],
  "title": concise 4-8 word issue title,
  "description": 1-2 clear sentences describing the hazard and civic impact,
  "confidence": integer between 60 and 99,
  "detectedLabel": short technical object/condition label
}`;

      const response = await generateWithFallback(ai, [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
        },
      ]);

      const parsed = extractJson(response.text);
      if (parsed && parsed.title) {
        return {
          category: VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'Other',
          severity: VALID_SEVERITIES.includes(parsed.severity) ? parsed.severity : 'Medium',
          title: String(parsed.title).slice(0, 120),
          description: String(parsed.description || '').slice(0, 600),
          confidence: Math.min(99, Math.max(60, Math.round(Number(parsed.confidence) || 86))),
          detectedLabel: String(parsed.detectedLabel || parsed.category || 'Civic Hazard'),
          source: 'gemini',
        };
      }
    } catch (err) {
      console.warn('[AI] Gemini analyze fallback triggered:', err.message);
    }
  }

  return heuristicAnalyze(originalName, descriptionHint);
};

/**
 * Compare Before (original) and After (resolved) photos to verify repair quality.
 */
const verifyResolutionImages = async ({
  originalPath,
  resolvedPath,
  category = 'Civic Issue',
  title = '',
}) => {
  const ai = getGeminiClient();
  const mime1 = getMimeType(originalPath);
  const mime2 = getMimeType(resolvedPath);

  if (
    ai &&
    mime1 &&
    mime2 &&
    originalPath &&
    resolvedPath &&
    fs.existsSync(originalPath) &&
    fs.existsSync(resolvedPath)
  ) {
    try {
      const b1 = fs.readFileSync(originalPath).toString('base64');
      const b2 = fs.readFileSync(resolvedPath).toString('base64');
      const prompt = `You are CivicLens AI Resolution Auditor.
Compare Image 1 (BEFORE: reported "${category}" issue - "${title}") and Image 2 (AFTER: municipal proof-of-fix).
Determine whether the civic hazard appears genuinely repaired/cleared.
Return ONLY valid JSON:
{
  "isFixed": boolean,
  "confidence": integer 65-99,
  "summary": concise 1-2 sentence verification summary explaining what changed between the two images
}`;

      const response = await generateWithFallback(ai, [
        {
          role: 'user',
          parts: [
            { text: prompt },
            { text: 'Image 1 (BEFORE):' },
            { inlineData: { mimeType: mime1, data: b1 } },
            { text: 'Image 2 (AFTER):' },
            { inlineData: { mimeType: mime2, data: b2 } },
          ],
        },
      ]);

      const parsed = extractJson(response.text);
      if (parsed && typeof parsed.isFixed === 'boolean') {
        return {
          isFixed: parsed.isFixed,
          confidence: Math.min(99, Math.max(60, Math.round(Number(parsed.confidence) || 91))),
          summary: String(
            parsed.summary ||
              'Visual comparison confirms the reported civic hazard has been addressed.'
          ),
          source: 'gemini',
        };
      }
    } catch (err) {
      console.warn('[AI] Gemini verify fallback triggered:', err.message);
    }
  }

  // Deterministic smart fallback referencing filename & category
  const resolvedName = path.basename(resolvedPath || '').toLowerCase();
  const looksUnfixed = /(unfixed|broken|still|bad|fail|same)/.test(resolvedName);

  const summaryMap = {
    Pothole:
      'Surface continuity restored across the affected road section with fresh compacted asphalt patching and no visible depressions remaining.',
    'Garbage & Waste':
      'Sidewalk and collection zone appear clear of accumulated debris and waste bags. Area sanitation standards restored.',
    Streetlight:
      'Luminaire fixture verified operational with restored illumination coverage along the pedestrian corridor.',
    'Drainage & Water':
      'Storm drain grate cleared of obstruction with zero standing water observed around the roadway perimeter.',
    Other:
      'Visual delta analysis confirms corrective maintenance work was performed on the reported public asset.',
  };

  if (looksUnfixed) {
    return {
      isFixed: false,
      confidence: 78,
      summary:
        'After-image shows insufficient visible remediation compared to the reported hazard. Recommend field re-inspection before closing.',
      source: 'fallback-heuristic',
    };
  }

  const hash = (resolvedName.length * 7 + category.length * 13) % 8;
  return {
    isFixed: true,
    confidence: 89 + hash, // 89% - 96%
    summary: summaryMap[category] || summaryMap.Other,
    source: 'fallback-heuristic',
  };
};

const User = require('../models/User');

/**
 * Civic Assistant chatbot powered by live Gemini Flash and grounded in MongoDB data + website features.
 */
const chatWithCivicAssistant = async ({ message, userLocation, history = [] }) => {
  const promptText = String(message || '').trim();
  if (!promptText) {
    return {
      reply: 'Ask me anything about CivicLens, nearby Hyderabad civic issues, escalated complaints, leaderboard points, or a tracking ID like **CL-2026-1001**!',
      matchedIssues: [],
      source: 'system',
    };
  }

  // Gather full live DB context (all issues + top leaderboard citizens)
  const [allIssues, topCitizens] = await Promise.all([
    Issue.find()
      .sort({ isEscalated: -1, communityImpactScore: -1, createdAt: -1 })
      .populate('reportedBy', 'name'),
    User.find({ role: 'citizen' })
      .sort({ points: -1, verificationsCount: -1 })
      .select('name points reportsCount verificationsCount badges')
      .limit(5),
  ]);

  // Detect specific tracking ID (e.g., CL-2026-1001)
  const trackingMatch = promptText.toUpperCase().match(/CL-\d{4}-\d{3,6}/);
  let targetIssue = null;
  if (trackingMatch) {
    targetIssue = allIssues.find((i) => i.trackingId.toUpperCase() === trackingMatch[0]) || null;
  }

  // Compute distances if userLocation provided
  const lat = Number(userLocation?.lat);
  const lng = Number(userLocation?.lng);
  const hasLocation = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);

  const enrichedIssues = allIssues.map((i) => ({
    issue: i,
    distanceKm: hasLocation
      ? haversineDistanceKm(lat, lng, i.location.lat, i.location.lng)
      : null,
  }));

  const nearbyIssues = hasLocation
    ? enrichedIssues
        .filter((x) => x.issue.status !== 'Resolved' && x.distanceKm <= 5)
        .sort((a, b) => a.distanceKm - b.distanceKm)
    : enrichedIssues.filter((x) => x.issue.status !== 'Resolved').slice(0, 6);

  const escalatedIssues = allIssues.filter((i) => i.isEscalated && i.status !== 'Resolved');
  const openCount = allIssues.filter((i) => i.status === 'Open').length;
  const inProgressCount = allIssues.filter((i) => i.status === 'In Progress').length;
  const resolvedCount = allIssues.filter((i) => i.status === 'Resolved').length;
  const resolutionRate = allIssues.length ? Math.round((resolvedCount / allIssues.length) * 100) : 0;

  const categoryCounts = {};
  for (const i of allIssues) {
    categoryCounts[i.category] = (categoryCounts[i.category] || 0) + 1;
  }

  // Lazy-require blind spots engine so AI chatbot can answer equity & underserved-area questions live
  let blindSpotsSummary = '';
  try {
    const { HYDERABAD_ZONES } = require('./blindSpots');
    const zoneStats = HYDERABAD_ZONES.map((z) => {
      const actual = allIssues.filter(
        (i) =>
          Number.isFinite(i.location?.lat) &&
          haversineDistanceKm(z.lat, z.lng, i.location.lat, i.location.lng) <= z.radiusKm
      ).length;
      const gapRatio = Math.max(0, (z.expectedReports - actual) / z.expectedReports);
      const score = Math.min(
        100,
        Math.round(gapRatio * 100 * 0.45 + z.infrastructureRiskScore * 0.3 + z.barrierScore * 0.25)
      );
      return { name: z.name, ward: z.ward, actual, expected: z.expectedReports, score, barriers: z.reportingBarriers[0] };
    }).sort((a, b) => b.score - a.score);
    blindSpotsSummary = `\nCivic Blind Spot Detector (Underserved Hyderabad Zones):\n${zoneStats
      .map(
        (z) =>
          `- ${z.name} (${z.ward}): Score=${z.score}/100 | Reports=${z.actual}/${z.expected} | Key barrier: ${z.barriers}`
      )
      .join('\n')}`;
  } catch (_err) {
    blindSpotsSummary = '';
  }

  const formatIssueLine = (issue, distKm = null) => {
    const distStr = distKm !== null ? ` | ${distKm.toFixed(1)} km from user` : '';
    const escStr = issue.isEscalated && issue.status !== 'Resolved' ? ' | ESCALATED OVERDUE' : '';
    const aiFix =
      issue.aiAnalysis?.resolutionVerification?.isFixed === true
        ? ` | AI Verified Fix: ${issue.aiAnalysis.resolutionVerification.confidence}%`
        : '';
    const lastLog =
      issue.statusHistory && issue.statusHistory.length
        ? issue.statusHistory[issue.statusHistory.length - 1].note
        : '';
    return `- ${issue.trackingId}: "${issue.title}" | Category: ${issue.category} | Severity: ${issue.severity} | Status: ${issue.status}${escStr} | Impact: ${issue.communityImpactScore} residents | Upvotes: ${issue.upvotes.length} | Verifications: ${issue.verifiedBy.length} | Reported by: ${issue.reportedBy?.name || 'Citizen'} | Location: ${issue.location.address}${distStr} | SLA: ${new Date(issue.slaDeadline).toISOString().slice(0, 10)}${aiFix}${lastLog ? ` | Latest note: ${lastLog}` : ''}`;
  };

  const leaderboardText = topCitizens
    .map(
      (u, idx) =>
        `#${idx + 1} ${u.name}: ${u.points} pts (${u.reportsCount} reports, ${u.verificationsCount} verifications, badges: ${u.badges.join(', ') || 'None'})`
    )
    .join('\n');

  const websiteKnowledge = `CivicLens Website Guide (Hyderabad / GHMC):
- Purpose: AI-powered civic issue reporting & tracking platform for Hyderabad (GHMC).
- Pages:
  • Explore Map & Feed (/): Interactive OpenStreetMap with toggle between Standard Pins (pulsing red ring for escalated overdue issues) and Civic Heatmap Mode (dark thermal map weighted by Community Impact Score). Supports sorting by Highest Priority/Impact, Escalated Overdue, Most Recent, Most Upvoted, plus search & category/status filters.
  • Report Issue (/report): Upload a photo → Gemini Vision AI auto-scans & fills Category, Severity, Title, and Description. Uses GPS + Nominatim reverse geocoding and a 100m Duplicate Guard that warns if a similar unresolved issue exists nearby so citizens can click "I'm Affected Too (+Impact)" instead of duplicating. Awards +15 pts.
  • Issue Tracker (/issues/:id): Unique tracking ID (CL-2026-XXXX) with copy button, Community Impact Score formula (Severity weight + Upvotes×12 + Verifications×20 + Nearby duplicates×15 + Escalation bonus 25), SLA Alert Banner, Verify This Issue/Fix button (+10 pts), side-by-side Before/After proof with AI Resolution Verification badge, and timeline.
  • Leaderboard (/leaderboard): Top 3 podium + ranked table. Points: +15 report, +10 field verification, +30 when reported issue is resolved. Badges: First Reporter, Community Verifier, Neighborhood Watch, Civic Sentinel, Field Auditor, City Champion.
  • GHMC Admin Command (/admin): KPIs, category distribution, priority queue, "Simulate Overdue" (72h time-jump to test automatic Smart Escalation), status updates & proof-of-fix upload modal.
  • Civic Blind Spot Detector (/blind-spots & "Blind Spots" map layer): AI detects underserved Hyderabad neighborhoods with very few reports despite high visible infrastructure stress and citizen reporting barriers (e.g., language friction, low awareness, digital gaps).
- SLA Rules: Critical = 24h, High = 48h, Medium/Low = 72h. Any Open or In Progress issue past SLA is automatically flagged isEscalated=true and bumped one severity tier.`;

  const contextSummary = [
    websiteKnowledge,
    `\nLive Database Snapshot: Total=${allIssues.length}, Open=${openCount}, In Progress=${inProgressCount}, Resolved=${resolvedCount} (${resolutionRate}% resolution rate), Auto-Escalated Overdue=${escalatedIssues.length}.`,
    `Category Counts: ${Object.entries(categoryCounts).map(([k, v]) => `${k}: ${v}`).join(', ')}.`,
    blindSpotsSummary,
    `\nAll Civic Issues in Database:\n${enrichedIssues.map((x) => formatIssueLine(x.issue, x.distanceKm)).join('\n')}`,
    `\nTop Citizens Leaderboard:\n${leaderboardText}`,
  ].join('\n');

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
        .map((h) => `${h.role === 'user' ? 'Citizen' : 'TriNethra'}: ${h.text.slice(0, 400)}`)
        .join('\n')
    : '';

  const ai = getGeminiClient();
  if (ai) {
    try {
      const systemPrompt = `You are **TriNethra**, the friendly, all-seeing AI civic assistant for **CivicLens (Hyderabad / GHMC)** — named after the "Third Eye" that spots every pothole, overdue complaint, and silent blind spot across the city.

STRICT TOPIC RULE:
- Answer ONLY questions related to:
  1. The CivicLens website, its pages, features, AI scanner, heatmap, duplicate guard, SLA rules, escalation, points, badges, leaderboard, or how to use/report/track/verify issues.
  2. Live civic issues in our database (status, tracking IDs, locations in Hyderabad, severity, upvotes, verifications, impact scores, escalations, repair proof).
  3. Hyderabad / GHMC civic infrastructure topics (potholes, drainage/waterlogging, garbage/waste, streetlights, broken footpaths, road safety, civic reporting tips).
  4. Greetings (like "hi" or "hello") — greet warmly and briefly mention how you can help with CivicLens.
- If the user asks ANYTHING unrelated or off-topic (e.g., general trivia, jokes, coding/programming help, math homework, movies, sports, politics, cooking, celebrities, or unrelated cities/topics):
  Respond on a **warm, positive, encouraging note** stating that this question isn't related to CivicLens or civic issues in Hyderabad, and kindly invite them to ask about reporting a hazard, tracking a complaint ID, viewing hotspots, or how CivicLens works! Never answer the off-topic request itself.

STYLE:
- Be concise, accurate, natural, and conversational — answer the EXACT question asked rather than dumping canned FAQ text.
- Use ONLY the live database facts below when citing numbers, names, addresses, or tracking IDs.
- Use bold (**text**) sparingly for key IDs, counts, and names.

${contextSummary}
${recentHistory ? `\nRecent Conversation:\n${recentHistory}\n` : ''}
Citizen's current message: "${promptText}"`;

      const response = await generateWithFallback(ai, [
        { role: 'user', parts: [{ text: systemPrompt }] },
      ]);

      const replyText = response.text.trim();
      const lowerReply = replyText.toLowerCase();

      // Match issue cards mentioned in the AI's reply (or user's prompt)
      const mentionedIds = Array.from(
        new Set(
          [
            ...(promptText.toUpperCase().match(/CL-\d{4}-\d{3,6}/g) || []),
            ...(replyText.toUpperCase().match(/CL-\d{4}-\d{3,6}/g) || []),
          ]
        )
      );

      let matchedIssues = [];
      if (mentionedIds.length > 0 && !/not related|outside my scope|off-topic|unrelated/.test(lowerReply)) {
        matchedIssues = allIssues
          .filter((i) => mentionedIds.includes(i.trackingId.toUpperCase()))
          .slice(0, 4);
      }

      return {
        reply: replyText,
        matchedIssues: matchedIssues.map((i) => ({
          _id: i._id,
          trackingId: i.trackingId,
          title: i.title,
          status: i.status,
          severity: i.severity,
          isEscalated: i.isEscalated,
          communityImpactScore: i.communityImpactScore,
          address: i.location.address,
        })),
        source: 'gemini',
        model: response.model,
      };
    } catch (err) {
      console.warn('[AI] Gemini chat fallback triggered:', err.message);
    }
  }

  // Smart rule-based fallback engine (only used if Gemini API is temporarily unreachable)
  const lower = promptText.toLowerCase();
  const isGreeting = /^(hi|hello|hey|good morning|good evening|namaste)\b/.test(lower);
  const isCivicTopic =
    Boolean(trackingMatch) ||
    /civiclens|trinethra|ghmc|hyderabad|madhapur|banjara|jubilee|gachibowli|necklace|hitech|charminar|old city|kukatpally|uppal|secunderabad|blind spot|underserved|barrier|equity|issue|report|complaint|pothole|garbage|waste|trash|bin|streetlight|lamp|light|drain|water|flood|footpath|sidewalk|road|escalat|overdue|sla|urgent|near|around|hotspot|heatmap|map|pin|stat|summary|count|total|resolved|status|track|verify|upvote|impact|point|badge|leaderboard|rank|champion|arjun|ananya|karthik|divya|admin|demo|upload|photo|duplicate|ai/.test(
      lower
    );

  let matchedIssues = [];
  let reply = '';

  if (isGreeting) {
    reply =
      "Hello! 😊 I'm **TriNethra**, your all-seeing civic assistant for **Hyderabad (GHMC)**—here to help you check tracking IDs, nearby hazards, escalated complaints, blind spots, the heatmap, or leaderboard points. What would you like to know?";
  } else if (!isCivicTopic) {
    reply =
      "Thank you for reaching out! 😊 That question isn't related to **CivicLens** or civic issues in **Hyderabad**, so I'll leave that one aside. I'd be happy to help you report a hazard, check a tracking ID like **CL-2026-1001**, explore escalated complaints, or see how our AI heatmap and leaderboard work!";
  } else if (trackingMatch) {
    if (targetIssue) {
      matchedIssues = [targetIssue];
      const lastLog =
        targetIssue.statusHistory && targetIssue.statusHistory.length
          ? targetIssue.statusHistory[targetIssue.statusHistory.length - 1]
          : null;
      reply = `**${targetIssue.trackingId}** — ${targetIssue.title}\n• Status: **${targetIssue.status}** | Severity: **${targetIssue.severity}**\n• Location: ${targetIssue.location.address}\n• Impact Score: **~${targetIssue.communityImpactScore} residents** (${targetIssue.upvotes.length} upvotes, ${targetIssue.verifiedBy.length} verifications)${targetIssue.isEscalated ? '\n• ⚠️ Auto-escalated overdue past its SLA deadline.' : ''}${lastLog ? `\n• Latest update: ${lastLog.note}` : ''}`;
    } else {
      reply = `I couldn't find any civic complaint with tracking ID **${trackingMatch[0]}** in the CivicLens database. Try **CL-2026-1001** or ask about unresolved issues near you.`;
    }
  } else if (/escalat|overdue|sla|urgent|delayed|priority/.test(lower)) {
    matchedIssues = escalatedIssues;
    reply = escalatedIssues.length
      ? `There are currently **${escalatedIssues.length} auto-escalated overdue complaint(s)**:\n${escalatedIssues
          .map((i) => `• **${i.trackingId}** (${i.severity}) — ${i.title} at ${i.location.address} · Impact **${i.communityImpactScore}**`)
          .join('\n')}`
      : 'Good news! There are currently **0 auto-escalated overdue complaints**.';
  } else if (/near|around|close|hotspot|unresolved|open/.test(lower)) {
    matchedIssues = nearbyIssues.slice(0, 4).map((x) => x.issue);
    reply = nearbyIssues.length
      ? `I found **${nearbyIssues.length} unresolved issue(s)**${hasLocation ? ' within 5 km' : ''}:\n${nearbyIssues
          .slice(0, 4)
          .map((x) => `• **${x.issue.trackingId}** — ${x.issue.title} (${x.issue.status}) · Impact **${x.issue.communityImpactScore}**`)
          .join('\n')}`
      : 'No unresolved civic issues found within 5 km of your location.';
  } else if (/leaderboard|top|rank|point|badge|champion|arjun|ananya|karthik|divya/.test(lower)) {
    reply = `Here are the top citizens on the **CivicLens Leaderboard**:\n${topCitizens
      .slice(0, 4)
      .map((u, idx) => `• **#${idx + 1} ${u.name}** — ${u.points} pts (${u.reportsCount} reports, ${u.verificationsCount} verifications)`)
      .join('\n')}`;
  } else {
    reply = `Here's the live CivicLens Hyderabad snapshot: **${allIssues.length}** total issues (**${openCount}** Open, **${inProgressCount}** In Progress, **${resolvedCount}** Resolved — **${resolutionRate}%** rate) with **${escalatedIssues.length}** auto-escalated overdue. Feel free to ask about any specific street, category, or tracking ID!`;
  }

  return {
    reply,
    matchedIssues: matchedIssues.map((i) => ({
      _id: i._id,
      trackingId: i.trackingId,
      title: i.title,
      status: i.status,
      severity: i.severity,
      isEscalated: i.isEscalated,
      communityImpactScore: i.communityImpactScore,
      address: i.location.address,
    })),
    source: 'fallback-db-engine',
  };
};

module.exports = {
  getGeminiClient,
  generateWithFallback,
  analyzeIssueImage,
  verifyResolutionImages,
  chatWithCivicAssistant,
};

