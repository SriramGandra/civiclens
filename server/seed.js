const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Issue = require('./models/Issue');
const { uploadsDir } = require('./middleware/upload');
const { runSmartEscalationCheck } = require('./utils/escalation');
const { computeImpactScore } = require('./utils/issueHelpers');

const ensureUploadsDir = () => {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
};

/**
 * Removes legacy SVG placeholder assets while keeping all real civic JPEG/PNG photos
 * downloaded into /server/uploads.
 */
const ensureSeedImages = () => {
  ensureUploadsDir();

  for (const file of fs.readdirSync(uploadsDir)) {
    if (file.startsWith('seed-') && file.endsWith('.svg')) {
      fs.unlinkSync(path.join(uploadsDir, file));
    }
  }

  const jpgCount = fs
    .readdirSync(uploadsDir)
    .filter((f) => f.startsWith('seed-') && /\.(jpg|jpeg|png|webp)$/i.test(f)).length;
  console.log(`[Seed] Verified ${jpgCount} real Hyderabad civic photo(s) in /server/uploads`);
};

const seed = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/civiclens';
  await mongoose.connect(uri);
  console.log(`[Seed] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);

  ensureSeedImages();

  await User.deleteMany({});
  await Issue.deleteMany({});

  const demoPassword = await bcrypt.hash('password123', 10);
  const officialPassword = await bcrypt.hash('ghmc@2026', 10);

  // 2 GHMC Admin accounts (demo + dedicated official) + 4 Active Hyderabad Citizens
  const [admin, _official, arjun, ananya, karthik, divya] = await User.insertMany([
    {
      name: 'GHMC Admin',
      email: 'admin@civiclens.gov.in',
      password: demoPassword,
      role: 'admin',
      points: 0,
      reportsCount: 0,
      verificationsCount: 0,
      badges: ['GHMC Officer'],
    },
    {
      name: 'Ramesh Goud',
      email: 'officer@ghmc.gov.in',
      password: officialPassword,
      role: 'admin',
      points: 0,
      reportsCount: 0,
      verificationsCount: 0,
      badges: ['GHMC Officer', 'Circle 20 Madhapur'],
    },
    {
      name: 'Arjun Reddy',
      email: 'arjun@civiclens.in',
      password: demoPassword,
      role: 'citizen',
      points: 245,
      reportsCount: 5,
      verificationsCount: 6,
      badges: ['First Reporter', 'Community Verifier', 'Neighborhood Watch', 'Civic Sentinel', 'Field Auditor', 'City Champion'],
    },
    {
      name: 'Ananya Rao',
      email: 'ananya@civiclens.in',
      password: demoPassword,
      role: 'citizen',
      points: 190,
      reportsCount: 4,
      verificationsCount: 4,
      badges: ['First Reporter', 'Community Verifier', 'Neighborhood Watch', 'Field Auditor', 'City Champion'],
    },
    {
      name: 'Karthik Sharma',
      email: 'karthik@civiclens.in',
      password: demoPassword,
      role: 'citizen',
      points: 135,
      reportsCount: 3,
      verificationsCount: 3,
      badges: ['First Reporter', 'Community Verifier', 'Neighborhood Watch', 'Field Auditor', 'City Champion'],
    },
    {
      name: 'Divya Nair',
      email: 'divya@civiclens.in',
      password: demoPassword,
      role: 'citizen',
      points: 85,
      reportsCount: 2,
      verificationsCount: 2,
      badges: ['First Reporter', 'Community Verifier'],
    },
  ]);

  const now = Date.now();
  const hrsAgo = (h) => new Date(now - h * 60 * 60 * 1000);
  const hrsAhead = (h) => new Date(now + h * 60 * 60 * 1000);

  // 8 realistic Hyderabad civic issues:
  // Cluster of 4 unresolved issues tightly positioned around Madhapur / HITEC City
  // (produces a vivid thermal hotspot on the Civic Heatmap), including 2 overdue auto-escalated issues.
  const rawIssues = [
    {
      trackingId: 'CL-2026-1001',
      title: 'Deep Crater Pothole near Cyber Towers Signal',
      description:
        'A wide, deep asphalt pothole right in the left-turn lane near the Cyber Towers junction in Madhapur. Two-wheelers and autos swerve dangerously during IT corridor peak hours.',
      category: 'Pothole',
      severity: 'High', // Auto-bumps to Critical via runSmartEscalationCheck()
      status: 'Open',
      imageUrl: '/uploads/seed-pothole-madhapur.jpg',
      location: {
        lat: 17.4486,
        lng: 78.3908,
        address: 'Hitech City Main Rd, Cyber Towers Junction, Madhapur, Hyderabad',
      },
      reportedBy: arjun._id,
      upvotes: [arjun._id, ananya._id, karthik._id, divya._id],
      verifiedBy: [ananya._id, karthik._id],
      isEscalated: false,
      slaDeadline: hrsAgo(38), // OVERDUE -> Smart Escalation triggers!
      aiAnalysis: {
        detectedLabel: 'Severe Asphalt Pothole / Road Crater',
        confidence: 94,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(86),
          note: 'Issue submitted by Arjun Reddy and assigned tracking ID CL-2026-1001.',
        },
        {
          status: 'Open',
          updatedAt: hrsAgo(70),
          note: 'Ananya Rao field-verified that this hazard exists.',
        },
      ],
      createdAt: hrsAgo(86),
    },
    {
      trackingId: 'CL-2026-1002',
      title: 'Blocked Storm Drain & Waterlogging near Mindspace',
      description:
        'Heavy GHMC stormwater drain obstruction near Raheja Mindspace junction causing stagnant water to spill across half the lane and soak pedestrian crossings.',
      category: 'Drainage & Water',
      severity: 'High', // Auto-bumps to Critical via runSmartEscalationCheck()
      status: 'In Progress',
      imageUrl: '/uploads/seed-drainage-mindspace.jpg',
      location: {
        lat: 17.4496,
        lng: 78.3895,
        address: 'Mindspace Rd, Opp. Raheja IT Park, Madhapur, Hyderabad',
      },
      reportedBy: ananya._id,
      upvotes: [ananya._id, arjun._id, karthik._id],
      verifiedBy: [arjun._id, divya._id],
      isEscalated: false,
      slaDeadline: hrsAgo(19), // OVERDUE -> Smart Escalation triggers!
      aiAnalysis: {
        detectedLabel: 'Storm Drain Blockage / Waterlogging',
        confidence: 92,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(67),
          note: 'Issue submitted by Ananya Rao and assigned tracking ID CL-2026-1002.',
        },
        {
          status: 'In Progress',
          updatedAt: hrsAgo(28),
          note: 'GHMC Circle 20 stormwater crew dispatched for desilting and drain jetting.',
        },
      ],
      createdAt: hrsAgo(67),
    },
    {
      trackingId: 'CL-2026-1003',
      title: 'Overflowing GHMC Garbage Bin near Durgam Cheruvu Metro',
      description:
        'Public waste bin completely overflowing onto the pedestrian footpath outside the Durgam Cheruvu Metro exit with loose plastic bags and wet waste piling up.',
      category: 'Garbage & Waste',
      severity: 'High',
      status: 'Open',
      imageUrl: '/uploads/seed-garbage-durgam.jpg',
      location: {
        lat: 17.4475,
        lng: 78.3919,
        address: 'Road No. 36, Durgam Cheruvu Metro Gate, Madhapur, Hyderabad',
      },
      reportedBy: karthik._id,
      upvotes: [karthik._id, arjun._id, divya._id],
      verifiedBy: [ananya._id],
      isEscalated: false,
      slaDeadline: hrsAhead(16),
      aiAnalysis: {
        detectedLabel: 'Uncollected Solid Waste / Bin Overflow',
        confidence: 91,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(32),
          note: 'Issue submitted by Karthik Sharma and assigned tracking ID CL-2026-1003.',
        },
      ],
      createdAt: hrsAgo(32),
    },
    {
      trackingId: 'CL-2026-1004',
      title: 'Flickering Streetlight along Inorbit Mall Road',
      description:
        'Two consecutive LED lamp posts keep flickering out every 15 minutes after 7 PM, creating dark blind spots for commuters walking toward Madhapur main road.',
      category: 'Streetlight',
      severity: 'Medium',
      status: 'Open',
      imageUrl: '/uploads/seed-streetlight-inorbit.jpg',
      location: {
        lat: 17.4481,
        lng: 78.3886,
        address: 'Inorbit Mall Approach Rd, Madhapur, Hyderabad',
      },
      reportedBy: divya._id,
      upvotes: [divya._id, arjun._id],
      verifiedBy: [karthik._id],
      isEscalated: false,
      slaDeadline: hrsAhead(42),
      aiAnalysis: {
        detectedLabel: 'Streetlight Fixture Outage / Flicker',
        confidence: 87,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(30),
          note: 'Issue submitted by Divya Nair and assigned tracking ID CL-2026-1004.',
        },
      ],
      createdAt: hrsAgo(30),
    },
    {
      trackingId: 'CL-2026-1005',
      title: 'Dark Crosswalk — Complete Streetlight Outage',
      description:
        'Main junction LED streetlight pole near KBR Park entrance has been completely dead for three nights leaving a high-traffic pedestrian crossing unlit.',
      category: 'Streetlight',
      severity: 'High',
      status: 'In Progress',
      imageUrl: '/uploads/seed-streetlight-banjara.jpg',
      location: {
        lat: 17.4192,
        lng: 78.4310,
        address: 'Road No. 12 & KBR Park Junction, Banjara Hills, Hyderabad',
      },
      reportedBy: arjun._id,
      upvotes: [arjun._id, ananya._id, karthik._id],
      verifiedBy: [ananya._id],
      isEscalated: false,
      slaDeadline: hrsAhead(22),
      aiAnalysis: {
        detectedLabel: 'Non-Functional Public Luminaire',
        confidence: 89,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(26),
          note: 'Issue submitted by Arjun Reddy and assigned tracking ID CL-2026-1005.',
        },
        {
          status: 'In Progress',
          updatedAt: hrsAgo(10),
          note: 'GHMC electrical wing scheduled feeder relay box replacement.',
        },
      ],
      createdAt: hrsAgo(26),
    },
    {
      trackingId: 'CL-2026-1006',
      title: 'Broken Footpath Slabs near Jubilee Checkpost',
      description:
        'Multiple cracked and tilted concrete paving slabs along the sidewalk forcing pedestrians and senior citizens to step onto busy traffic lanes.',
      category: 'Other',
      severity: 'Medium',
      status: 'Open',
      imageUrl: '/uploads/seed-footpath-jubilee.jpg',
      location: {
        lat: 17.4312,
        lng: 78.4071,
        address: 'Jubilee Hills Checkpost, Road No. 45, Hyderabad',
      },
      reportedBy: ananya._id,
      upvotes: [ananya._id, divya._id],
      verifiedBy: [],
      isEscalated: false,
      slaDeadline: hrsAhead(54),
      aiAnalysis: {
        detectedLabel: 'Damaged Pedestrian Footpath Slab',
        confidence: 85,
        resolutionVerification: { isFixed: null, confidence: 0, summary: '' },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(18),
          note: 'Issue submitted by Ananya Rao and assigned tracking ID CL-2026-1006.',
        },
      ],
      createdAt: hrsAgo(18),
    },
    {
      trackingId: 'CL-2026-1007',
      title: 'Cracked Road Patch outside Gachibowli Stadium',
      description:
        'Wide pothole outside the stadium service entrance affecting morning runners and autos turning off Old Mumbai Highway.',
      category: 'Pothole',
      severity: 'Medium',
      status: 'Resolved',
      imageUrl: '/uploads/seed-pothole-gachibowli.jpg',
      resolvedImageUrl: '/uploads/seed-pothole-gachibowli-fixed.jpg',
      location: {
        lat: 17.4401,
        lng: 78.3489,
        address: 'Old Mumbai Hwy, Gachibowli, Hyderabad',
      },
      reportedBy: karthik._id,
      upvotes: [karthik._id, arjun._id, ananya._id],
      verifiedBy: [arjun._id, divya._id],
      isEscalated: false,
      slaDeadline: hrsAgo(40),
      aiAnalysis: {
        detectedLabel: 'Asphalt Surface Depression',
        confidence: 90,
        resolutionVerification: {
          isFixed: true,
          confidence: 94,
          summary:
            'Before/After visual inspection confirms smooth compacted hot-mix asphalt patching with full roadway surface continuity restored.',
        },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(112),
          note: 'Issue submitted by Karthik Sharma and assigned tracking ID CL-2026-1007.',
        },
        {
          status: 'In Progress',
          updatedAt: hrsAgo(72),
          note: 'GHMC road maintenance team assigned hot-mix patching unit.',
        },
        {
          status: 'Resolved',
          updatedAt: hrsAgo(34),
          note: 'Status updated to Resolved with proof-of-fix photo. AI Verification: Verified Fix (94% confidence).',
        },
      ],
      createdAt: hrsAgo(112),
    },
    {
      trackingId: 'CL-2026-1008',
      title: 'Uncollected Weekend Waste near Necklace Road Plaza',
      description:
        'Large mound of packaging waste and loose plastic litter left beside the Hussain Sagar promenade planter after weekend foot traffic.',
      category: 'Garbage & Waste',
      severity: 'Low',
      status: 'Resolved',
      imageUrl: '/uploads/seed-garbage-necklace.jpg',
      resolvedImageUrl: '/uploads/seed-garbage-necklace-fixed.jpg',
      location: {
        lat: 17.4239,
        lng: 78.4738,
        address: 'PV Narasimha Rao Marg (Necklace Road), Khairatabad, Hyderabad',
      },
      reportedBy: divya._id,
      upvotes: [divya._id, ananya._id],
      verifiedBy: [karthik._id],
      isEscalated: false,
      slaDeadline: hrsAgo(60),
      aiAnalysis: {
        detectedLabel: 'Street-Level Waste Accumulation',
        confidence: 88,
        resolutionVerification: {
          isFixed: true,
          confidence: 96,
          summary:
            'Promenade sidewalk and planter cleared completely of waste bags and debris with sanitized GHMC bin restored.',
        },
      },
      statusHistory: [
        {
          status: 'Open',
          updatedAt: hrsAgo(130),
          note: 'Issue submitted by Divya Nair and assigned tracking ID CL-2026-1008.',
        },
        {
          status: 'Resolved',
          updatedAt: hrsAgo(78),
          note: 'GHMC sanitation Swachh auto cleared waste and sanitized the zone. AI Verification: Verified Fix (96% confidence).',
        },
      ],
      createdAt: hrsAgo(130),
    },
  ];

  const docs = rawIssues.map((item) => ({
    ...item,
    communityImpactScore: computeImpactScore({
      severity: item.severity,
      upvotesCount: item.upvotes.length,
      verificationsCount: item.verifiedBy.length,
      nearbyDuplicatesCount: 0,
      isEscalated: false,
    }),
  }));

  await Issue.insertMany(docs);
  console.log(`[Seed] Inserted ${docs.length} Hyderabad civic issues and 5 Indian user accounts.`);

  const escResult = await runSmartEscalationCheck();
  console.log(
    `[Seed] Smart Escalation Engine ran: ${escResult.escalatedCount} issue(s) auto-escalated (${escResult.escalatedIds.join(', ')})`
  );

  console.log('\n[Seed] Demo Credentials (password for demo accounts: password123):');
  console.log('  • GHMC Official: officer@ghmc.gov.in (password: ghmc@2026)');
  console.log('  • GHMC Admin:    admin@civiclens.gov.in');
  console.log('  • Citizen:    arjun@civiclens.in');
  console.log('  • Citizen:    ananya@civiclens.in');
  console.log('  • Citizen:    karthik@civiclens.in');
  console.log('  • Citizen:    divya@civiclens.in');

  await mongoose.disconnect();
  console.log('[Seed] Complete!');
};

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
