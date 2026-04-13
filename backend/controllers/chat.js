/**
 * ClipChat – Chat Controller
 * Handles all API routes for video processing and AI chat interactions.
 */

import express from "express";
import { TranscriptService } from "../services/transcript.js";
import { VectorStoreService } from "../services/vectorStore.js";
import { AIService } from "../services/ai.js";

const router = express.Router();

// Service singletons
const transcriptService = new TranscriptService();
const vectorStoreService = new VectorStoreService();
const aiService = new AIService();

/**
 * POST /api/chat/process-video
 * Fetches the transcript for a given video and indexes it in the vector store.
 */
router.post("/process-video", async (req, res) => {
  try {
    const { videoId, videoUrl } = req.body;

    if (!videoId && !videoUrl) {
      return res.status(400).json({ error: "A video ID or URL is required." });
    }

    const resolvedId = videoId ?? transcriptService.extractVideoId(videoUrl);

    if (!resolvedId) {
      return res.status(400).json({ error: "Could not resolve a valid YouTube video ID." });
    }

    console.log(`[ClipChat] Processing video: ${resolvedId}`);

    // Fetch transcript and metadata in parallel
    let transcript, videoMeta;
    try {
      [transcript, videoMeta] = await Promise.all([
        transcriptService.fetchTranscript(resolvedId),
        transcriptService.fetchVideoMeta(resolvedId),
      ]);
    } catch (err) {
      console.error("[ClipChat] Transcript fetch failed:", err.message);
      return res.status(404).json({ error: err.message });
    }

    // Split transcript into overlapping chunks
    const chunks = await aiService.chunkTranscript(transcript);

    if (!chunks?.length) {
      return res.status(500).json({ error: "Transcript chunking produced no results." });
    }

    console.log(`[ClipChat] Indexing ${chunks.length} chunks for video: ${resolvedId}`);
    await vectorStoreService.indexChunks(chunks, resolvedId);

    return res.status(200).json({
      success: true,
      message: "Video processed and indexed successfully.",
      videoId: resolvedId,
      chunkCount: chunks.length,
      meta: videoMeta,
    });
  } catch (err) {
    console.error("[ClipChat] process-video error:", err);
    return res.status(500).json({
      error: err.message ?? "Failed to process video.",
      ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
    });
  }
});

/**
 * POST /api/chat/ask
 * Accepts a question and returns an AI-generated answer grounded in the video transcript.
 */
router.post("/ask", async (req, res) => {
  try {
    const { videoId, question, conversationId } = req.body;

    if (!videoId || !question) {
      return res.status(400).json({ error: "Both videoId and question are required." });
    }

    const isReady = await vectorStoreService.isIndexed(videoId);

    if (!isReady) {
      return res.status(404).json({
        error: "This video has not been processed yet. Please process it first.",
      });
    }

    console.log(`[ClipChat] Question for ${videoId}: "${question}"`);

    // Retrieve relevant transcript chunks
    const relevantChunks = await vectorStoreService.search(videoId, question, 3);

    // Generate grounded AI response
    const answer = await aiService.generateAnswer(question, relevantChunks);

    return res.status(200).json({
      success: true,
      answer,
      sourcesUsed: relevantChunks.length,
      conversationId: conversationId ?? `conv_${Date.now()}`,
    });
  } catch (err) {
    console.error("[ClipChat] ask error:", err);
    return res.status(500).json({
      error: "Failed to generate a response.",
      ...(process.env.NODE_ENV !== "production" && { detail: err.message }),
    });
  }
});

/**
 * GET /api/chat/status/:videoId
 * Returns whether a given video has been indexed.
 */
router.get("/status/:videoId", async (req, res) => {
  try {
    const { videoId } = req.params;
    const indexed = await vectorStoreService.isIndexed(videoId);

    return res.status(200).json({
      videoId,
      indexed,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[ClipChat] status check error:", err);
    return res.status(500).json({ error: "Could not check video status." });
  }
});

/**
 * DELETE /api/chat/video/:videoId
 * Removes all indexed data for a given video.
 */
router.delete("/video/:videoId", async (req, res) => {
  try {
    const { videoId } = req.params;
    await vectorStoreService.removeIndex(videoId);

    return res.status(200).json({
      success: true,
      message: `All data for video ${videoId} has been removed.`,
    });
  } catch (err) {
    console.error("[ClipChat] delete error:", err);
    return res.status(500).json({ error: "Failed to delete video data." });
  }
});

export default router;

/**
 * GET /api/chat/stats
 * Returns aggregate stats about indexed videos.
 */
router.get("/stats", async (_req, res) => {
  try {
    const videos = await vectorStoreService.listIndexedVideos();
    return res.status(200).json({
      indexedVideoCount: videos.length,
      videoIds: videos,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[ClipChat] stats error:", err);
    return res.status(500).json({ error: "Could not retrieve stats." });
  }
});
