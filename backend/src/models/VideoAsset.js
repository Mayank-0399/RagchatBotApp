import mongoose from 'mongoose';

const videoAssetSchema = new mongoose.Schema(
  {
    sourceKey: { type: String, required: true, unique: true, index: true },
    platform: { type: String, enum: ['youtube', 'instagram'], required: true },
    externalId: String,
    url: String,
    payload: { type: mongoose.Schema.Types.Mixed, required: true }
  },
  { timestamps: true }
);

export const VideoAsset = mongoose.model('VideoAsset', videoAssetSchema);
