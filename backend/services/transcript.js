/**
 * ClipChat – Transcript Service
 * Handles YouTube video transcript fetching and metadata extraction.
 */

import { YoutubeLoader } from "@langchain/community/document_loaders/web/youtube";

export class TranscriptService {
  /**
   * Extracts a YouTube video ID from a full URL or returns the raw ID if provided.
   * @param {string} input - A YouTube URL or raw video ID
   * @returns {string|null}
   */
  extractVideoId(input) {
    if (!input) return null;

    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]{11})/,
      /^([A-Za-z0-9_-]{11})$/,
    ];

    for (const pattern of patterns) {
      const match = input.match(pattern);
      if (match) return match[1];
    }

    return null;
  }

  /**
   * Fetches the full transcript text for a YouTube video.
   * @param {string} videoId
   * @returns {Promise<string>}
   */
  async fetchTranscript(videoId) {
    try {
      console.log(`[TranscriptService] Fetching transcript for: ${videoId}`);

      const loader = YoutubeLoader.createFromUrl(
        `https://www.youtube.com/watch?v=${videoId}`,
        { language: "en", addVideoInfo: false }
      );

      const docs = await loader.load();

      if (!docs?.length || !docs[0].pageContent?.trim()) {
        throw new Error("No transcript content returned for this video.");
      }

      console.log(`[TranscriptService] Transcript fetched (${docs[0].pageContent.length} chars)`);
      return docs[0].pageContent;
    } catch (err) {
      console.error("[TranscriptService] fetchTranscript error:", err.message);

      if (err.message.toLowerCase().includes("subtitles are disabled")) {
        throw new Error("Subtitles are disabled for this video — no transcript available.");
      }

      throw new Error("Failed to retrieve the video transcript. Please try another video.");
    }
  }

  /**
   * Fetches metadata (title, channel, etc.) for a YouTube video.
   * @param {string} videoId
   * @returns {Promise<object>}
   */
  async fetchVideoMeta(videoId) {
    try {
      const loader = YoutubeLoader.createFromUrl(
        `https://www.youtube.com/watch?v=${videoId}`,
        { language: "en", addVideoInfo: true }
      );

      const docs = await loader.load();

      if (!docs?.length) {
        throw new Error("Could not retrieve video metadata.");
      }

      return docs[0].metadata ?? {};
    } catch (err) {
      console.error("[TranscriptService] fetchVideoMeta error:", err.message);
      // Non-critical — return an empty object rather than throwing
      return {};
    }
  }
}
