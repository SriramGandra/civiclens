const Issue = require('../models/Issue');
const { haversineDistanceKm } = require('./geo');
const { getGeminiClient, generateWithFallback } = require('./ai');

// Hyderabad / GHMC zone baselines combining municipal infra stress indicators
// & known citizen reporting barrier factors (awareness, language, digital access).
const HYDERABAD_ZONES = [
  {
    id: 'madhapur-hitec',
    name: 'Madhapur / HITEC City',
    ward: 'Circle 20 · Serilingampally',
    lat: 17.4486,
    lng: 78.3908,
    radiusKm: 1.8,
    populationDensity: 'High',
    expectedReports: 4,
    infrastructureRiskScore: 76,
    visibleIndicators: ['Peak-hour asphalt wear', 'Storm drain silting', 'Heavy footfall waste'],
    reportingBarriers: ['Low barrier — high smartphone & civic app adoption'],
    barrierScore: 18,
  },
  {
    id: 'banjara-hills',
    name: 'Banjara Hills',
    ward: 'Circle 18 · Jubilee/Banjara',
    lat: 17.4192,
    lng: 78.431,
    radiusKm: 1.8,
    populationDensity: 'Medium',
    expectedReports: 2,
    infrastructureRiskScore: 54,
    visibleIndicators: ['Isolated night-time dark stretches', 'Roadside debris'],
    reportingBarriers: ['Low barrier — strong ward awareness'],
    barrierScore: 22,
  },
  {
    id: 'jubilee-hills',
    name: 'Jubilee Hills',
    ward: 'Circle 18 · Jubilee Hills',
    lat: 17.4312,
    lng: 78.4071,
    radiusKm: 1.8,
    populationDensity: 'Medium',
    expectedReports: 2,
    infrastructureRiskScore: 50,
    visibleIndicators: ['Cracked footpath slabs near checkpost', 'Utility trench patches'],
    reportingBarriers: ['Low barrier — resident welfare associations active'],
    barrierScore: 20,
  },
  {
    id: 'gachibowli',
    name: 'Gachibowli',
    ward: 'Circle 20 · Gachibowli',
    lat: 17.4401,
    lng: 78.3489,
    radiusKm: 2.0,
    populationDensity: 'High',
    expectedReports: 3,
    infrastructureRiskScore: 62,
    visibleIndicators: ['Service road cracks', 'Construction dust & runoff'],
    reportingBarriers: ['Low-moderate — migrant commuter turnover'],
    barrierScore: 30,
  },
  {
    id: 'khairatabad-necklace',
    name: 'Khairatabad / Necklace Rd',
    ward: 'Circle 17 · Khairatabad',
    lat: 17.4239,
    lng: 78.4738,
    radiusKm: 2.0,
    populationDensity: 'High',
    expectedReports: 3,
    infrastructureRiskScore: 68,
    visibleIndicators: ['Lakeside plaza littering', 'Stormwater drain bottlenecks'],
    reportingBarriers: ['Moderate — transient weekend crowds rarely report'],
    barrierScore: 42,
  },
  {
    id: 'old-city-charminar',
    name: 'Old City / Charminar – Falaknuma',
    ward: 'Circle 9 · Charminar',
    lat: 17.3616,
    lng: 78.4747,
    radiusKm: 2.4,
    populationDensity: 'Very High',
    expectedReports: 5,
    infrastructureRiskScore: 92,
    visibleIndicators: [
      'Dense narrow-lane waterlogging',
      'Aged asphalt & utility cuts',
      'Unlit heritage side-streets',
      'Overburdened waste collection points',
    ],
    reportingBarriers: [
      'High barrier — English-only portal friction (Urdu/Telugu needed)',
      'Low CivicLens awareness among shopkeepers & residents',
      'Skepticism that digital complaints yield quick ward visits',
    ],
    barrierScore: 86,
  },
  {
    id: 'kukatpally-balanagar',
    name: 'Kukatpally / Balanagar',
    ward: 'Circle 24 · Kukatpally',
    lat: 17.4849,
    lng: 78.4138,
    radiusKm: 2.4,
    populationDensity: 'Very High',
    expectedReports: 4,
    infrastructureRiskScore: 88,
    visibleIndicators: [
      'Industrial-zone pothole clusters',
      'Recurring monsoon drain overflow',
      'Open roadside dumping near bus bays',
    ],
    reportingBarriers: [
      'High barrier — shift-worker commute leaves little time to file',
      'Limited digital outreach & Telugu voice-first options',
      'Lower awareness of SLA escalation rights',
    ],
    barrierScore: 78,
  },
  {
    id: 'uppal-lb-nagar',
    name: 'Uppal / LB Nagar Corridor',
    ward: 'Circle 3 · Uppal / LB Nagar',
    lat: 17.4058,
    lng: 78.5591,
    radiusKm: 2.6,
    populationDensity: 'High',
    expectedReports: 3,
    infrastructureRiskScore: 79,
    visibleIndicators: [
      'Unlit suburban arterial stretches',
      'Unpaved colony link roads',
      'Delayed solid-waste pickup loops',
    ],
    reportingBarriers: [
      'Moderate-high — newer suburban wards with low app adoption',
      'Intermittent mobile connectivity in outer lanes',
    ],
    barrierScore: 68,
  },
  {
    id: 'secunderabad-tarnaka',
    name: 'Secunderabad / Tarnaka',
    ward: 'Circle 29 · Secunderabad',
    lat: 17.4399,
    lng: 78.4983,
    radiusKm: 2.2,
    populationDensity: 'High',
    expectedReports: 3,
    infrastructureRiskScore: 72,
    visibleIndicators: ['Aging road patches near transit hubs', 'Footpath encroachments'],
    reportingBarriers: [
      'Moderate — senior resident population prefers helpline/in-person desks',
    ],
    barrierScore: 56,
  },
];

// Simple in-memory cache so AI brief refreshes fast without burning quota on every tab switch
let cachedBrief = null;
let cachedAt = 0;
let cachedSignature = '';

const classifyBlindSpot = (score) => {
  if (score >= 70) return 'Critical Blind Spot';
  if (score >= 48) return 'Underserved';
  if (score >= 28) return 'Watchlist';
  return 'Well-Covered';
};

const computeBlindSpotsData = async ({ refreshAi = false } = {}) => {
  const issues = await Issue.find().select(
    'trackingId title category severity status isEscalated communityImpactScore location createdAt'
  );

  const zones = HYDERABAD_ZONES.map((zone) => {
    const matched = issues.filter((issue) => {
      if (!Number.isFinite(issue.location?.lat) || !Number.isFinite(issue.location?.lng)) {
        return false;
      }
      return (
        haversineDistanceKm(zone.lat, zone.lng, issue.location.lat, issue.location.lng) <=
        zone.radiusKm
      );
    });

    const actualReports = matched.length;
    const unresolvedReports = matched.filter((i) => i.status !== 'Resolved').length;
    const escalatedReports = matched.filter((i) => i.isEscalated && i.status !== 'Resolved').length;
    const totalImpact = matched.reduce((sum, i) => sum + (i.communityImpactScore || 0), 0);

    const reportingGapRatio = Math.max(
      0,
      (zone.expectedReports - actualReports) / zone.expectedReports
    );
    const coveragePct = Math.min(100, Math.round((actualReports / zone.expectedReports) * 100));

    // Weighted Blind Spot Score (0–100):
    // 45% Reporting Gap + 30% Visible Infrastructure Stress + 25% Reporting Barrier Index
    const blindSpotScore = Math.min(
      100,
      Math.round(
        reportingGapRatio * 100 * 0.45 +
          zone.infrastructureRiskScore * 0.3 +
          zone.barrierScore * 0.25
      )
    );

    const tier = classifyBlindSpot(blindSpotScore);

    // Deterministic actionable recommendation per zone
    const defaultAction =
      tier === 'Critical Blind Spot'
        ? `Deploy a proactive GHMC mobile inspection van in ${zone.name} and launch Telugu/Urdu WhatsApp reporting posters at local markets.`
        : tier === 'Underserved'
          ? `Schedule preventive ward audit for drainage & streetlights and partner with local RWAs to drive CivicLens onboarding.`
          : tier === 'Watchlist'
            ? `Monitor quarterly reporting trends and remind ward volunteers to verify resolved fixes.`
            : `Healthy citizen engagement. Prioritize resolving the ${unresolvedReports} active report(s) to maintain trust.`;

    return {
      ...zone,
      actualReports,
      unresolvedReports,
      escalatedReports,
      totalImpact,
      coveragePct,
      reportingGap: Math.max(0, zone.expectedReports - actualReports),
      blindSpotScore,
      tier,
      recommendedAction: defaultAction,
      sampleTrackingIds: matched.slice(0, 3).map((i) => i.trackingId),
    };
  });

  // Sort highest blind spot score first so underserved neighborhoods are front and center
  zones.sort((a, b) => b.blindSpotScore - a.blindSpotScore);

  const criticalZones = zones.filter((z) => z.tier === 'Critical Blind Spot');
  const underservedZones = zones.filter((z) => z.tier === 'Underserved');
  const wellCoveredZones = zones.filter((z) => z.tier === 'Well-Covered');
  const totalExpected = zones.reduce((s, z) => s + z.expectedReports, 0);
  const totalMatched = zones.reduce((s, z) => s + Math.min(z.actualReports, z.expectedReports), 0);
  const avgCoveragePct = totalExpected ? Math.round((totalMatched / totalExpected) * 100) : 0;

  const signature = zones.map((z) => `${z.id}:${z.actualReports}:${z.escalatedReports}`).join('|');
  const now = Date.now();
  const isCacheValid =
    !refreshAi && cachedBrief && cachedSignature === signature && now - cachedAt < 10 * 60 * 1000;

  let aiBrief = cachedBrief;
  let aiSource = 'cached';

  if (!isCacheValid) {
    const ai = getGeminiClient();
    if (ai) {
      try {
        const prompt = `You are CivicLens AI Equity Analyst for GHMC Hyderabad.
Analyze these live neighborhood reporting vs. visible infrastructure risk metrics:
${zones
  .map(
    (z) =>
      `- ${z.name} (${z.ward}): Actual=${z.actualReports}/${z.expectedReports} reports (${z.coveragePct}% coverage), InfraRisk=${z.infrastructureRiskScore}/100, Barriers=${z.barrierScore}/100, BlindSpotScore=${z.blindSpotScore}/100 [${z.tier}], Indicators: ${z.visibleIndicators.join(', ')}`
  )
  .join('\n')}

Return ONLY valid JSON with these exact keys:
{
  "headline": "concise 6-10 word civic equity finding",
  "summary": "2 clear sentences explaining which Hyderabad zones are blind spots and why citizens there may under-report",
  "recommendations": [
    "short concrete GHMC action #1",
    "short concrete GHMC action #2",
    "short concrete GHMC action #3"
  ]
}`;

        const resp = await generateWithFallback(ai, [{ role: 'user', parts: [{ text: prompt }] }], 12000);
        const cleaned = resp.text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
        const match = cleaned.match(/\{[\s\S]*\}/);
        const parsed = match ? JSON.parse(match[0]) : null;
        if (parsed?.headline && parsed?.summary) {
          aiBrief = {
            headline: String(parsed.headline),
            summary: String(parsed.summary),
            recommendations: Array.isArray(parsed.recommendations)
              ? parsed.recommendations.slice(0, 3).map(String)
              : [],
            model: resp.model,
            source: 'gemini',
            generatedAt: new Date().toISOString(),
          };
          aiSource = 'gemini';
        }
      } catch (err) {
        console.warn('[BlindSpots] Gemini insight fallback:', err.message);
      }
    }

    if (!aiBrief || aiSource !== 'gemini') {
      const topNames = criticalZones.map((z) => z.name).join(' and ') || zones[0]?.name;
      aiBrief = {
        headline: `${criticalZones.length} Critical Civic Blind Spot${criticalZones.length === 1 ? '' : 's'} Detected in Hyderabad`,
        summary: `${topNames} show high visible infrastructure stress (waterlogging, unlit lanes, road wear) but almost zero citizen portal reports compared to digitally active hubs like Madhapur / HITEC City. Language friction, low app awareness, and trust gaps are likely suppressing reporting.`,
        recommendations: [
          `Send proactive GHMC inspection teams to ${criticalZones[0]?.name || 'top underserved wards'} this week instead of waiting for tickets.`,
          'Launch Telugu & Urdu WhatsApp/QR reporting stickers at kirana shops, bus bays, and metro gates.',
          'Deploy monthly ward-level citizen camps showing resolved Before/After repairs to build reporting trust.',
        ],
        source: 'heuristic',
        generatedAt: new Date().toISOString(),
      };
      aiSource = 'heuristic';
    }

    cachedBrief = aiBrief;
    cachedAt = now;
    cachedSignature = signature;
  }

  return {
    kpis: {
      totalZones: zones.length,
      criticalCount: criticalZones.length,
      underservedCount: underservedZones.length,
      wellCoveredCount: wellCoveredZones.length,
      avgCoveragePct,
    },
    zones,
    aiBrief,
    computedAt: new Date().toISOString(),
  };
};

module.exports = { HYDERABAD_ZONES, computeBlindSpotsData };

