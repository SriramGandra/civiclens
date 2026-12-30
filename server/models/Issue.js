const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const issueSchema = new mongoose.Schema({
  trackingId: {
    type: String,
    unique: true,
    required: true,
    trim: true,
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: 140,
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: 1200,
  },
  category: {
    type: String,
    enum: ['Pothole', 'Garbage & Waste', 'Streetlight', 'Drainage & Water', 'Other'],
    required: true,
  },
  severity: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Critical'],
    default: 'Medium',
  },
  status: {
    type: String,
    enum: ['Open', 'In Progress', 'Resolved'],
    default: 'Open',
  },
  imageUrl: {
    type: String,
    required: [true, 'Issue photo is required'],
  },
  resolvedImageUrl: {
    type: String,
    default: '',
  },
  location: {
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  upvotes: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  verifiedBy: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  communityImpactScore: {
    type: Number,
    default: 10,
  },
  isEscalated: {
    type: Boolean,
    default: false,
  },
  escalatedAt: {
    type: Date,
    default: null,
  },
  slaDeadline: {
    type: Date,
    required: true,
  },
  aiAnalysis: {
    detectedLabel: {
      type: String,
      default: '',
    },
    confidence: {
      type: Number,
      default: 0,
    },
    resolutionVerification: {
      isFixed: { type: Boolean, default: null },
      confidence: { type: Number, default: 0 },
      summary: { type: String, default: '' },
    },
  },
  statusHistory: {
    type: [statusHistorySchema],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

issueSchema.index({ status: 1, isEscalated: -1, communityImpactScore: -1 });
issueSchema.index({ 'location.lat': 1, 'location.lng': 1 });

module.exports = mongoose.model('Issue', issueSchema);

