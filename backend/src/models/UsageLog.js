import mongoose from 'mongoose';

const usageLogSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    provider: String,
    model: String,
    promptCharacters: Number,
    answerCharacters: Number,
    estimatedInputTokens: Number,
    estimatedOutputTokens: Number,
    retrievedChunks: Number
  },
  { timestamps: true }
);

export const UsageLog = mongoose.model('UsageLog', usageLogSchema);
