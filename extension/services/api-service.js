/**
 * ClipChat – API Service
 * Thin wrapper around the ClipChat backend REST API.
 */

export class APIService {
  constructor(baseUrl = "http://localhost:3000/api/chat") {
    this.baseUrl = baseUrl;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  async _request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error ?? `Request failed with status ${res.status}`);
    }

    return data;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Sends a video to the backend for transcript extraction and indexing.
   * @param {string} videoId
   * @returns {Promise<{ success: boolean, chunkCount: number }>}
   */
  async processVideo(videoId) {
    return this._request("/process-video", {
      method: "POST",
      body: JSON.stringify({ videoId }),
    });
  }

  /**
   * Checks whether a video has already been indexed.
   * @param {string} videoId
   * @returns {Promise<{ indexed: boolean }>}
   */
  async checkStatus(videoId) {
    return this._request(`/status/${videoId}`);
  }

  /**
   * Sends a question and returns the AI answer.
   * @param {string} videoId
   * @param {string} question
   * @param {string|null} conversationId
   * @returns {Promise<{ answer: string, conversationId: string }>}
   */
  async ask(videoId, question, conversationId = null) {
    return this._request("/ask", {
      method: "POST",
      body: JSON.stringify({ videoId, question, conversationId }),
    });
  }

  /**
   * Removes all indexed data for a video.
   * @param {string} videoId
   */
  async deleteVideo(videoId) {
    return this._request(`/video/${videoId}`, { method: "DELETE" });
  }
}
