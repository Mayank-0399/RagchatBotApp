import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    citations: [
      {
        videoId: String,
        chunkIndex: Number,
        source: String
      }
    ]
  },
  { timestamps: true }
);

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
