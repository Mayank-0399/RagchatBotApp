import mongoose from 'mongoose';

const metricSchema = new mongoose.Schema(
  {
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 }
  },
  { _id: false }
);

const videoSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    videoId: { type: String, enum: ['A', 'B'], required: true },
    platform: { type: String, enum: ['youtube', 'instagram'], required: true },
    url: { type: String, required: true },
    externalId: String,
    title: String,
    creator: String,
    followerCount: Number,
    hashtags: [String],
    uploadDate: Date,
    durationSeconds: Number,
    metrics: metricSchema,
    transcriptSource: { type: String, default: 'unknown' },
    ingestionWarnings: [String],
    transcriptSegments: [
      {
        text: String,
        startMs: Number,
        durationMs: Number
      }
    ],
    hookText: String,
    cacheHit: { type: Boolean, default: false },
    transcript: { type: String, default: '' }
  },
  { timestamps: true }
);

videoSchema.index({ runId: 1, videoId: 1 }, { unique: true });

export const Video = mongoose.model('Video', videoSchema);
