/**
 * ClipChat – Background Service Worker
 * Manages video state, processes videos, and handles cross-context messaging.
 */

const API_BASE = "http://localhost:3000/api/chat";

console.log("[ClipChat] Background service worker started.");

class ClipChatBackground {
  constructor() {
    this.activeVideo = null;
    this._registerListeners();
  }

  _registerListeners() {
    // On install: store default config
    chrome.runtime.onInstalled.addListener(({ reason }) => {
      console.log("[ClipChat] Extension installed:", reason);
      if (reason === "install") {
        chrome.storage.local.set({ clipchat_installed: true, version: "1.0.0" });
      }
    });

    // Central message router
    chrome.runtime.onMessage.addListener((msg, sender, respond) => {
      this._route(msg, sender, respond);
      return true; // Keep channel open for async responses
    });

    // Detect YouTube navigation (SPA-aware)
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === "complete" && tab.url?.includes("youtube.com/watch")) {
        console.log("[ClipChat] YouTube video page detected:", tab.url);
      }
    });
  }

  async _route(msg, sender, respond) {
    try {
      switch (msg.type) {
        case "VIDEO_CHANGED":
          await this._onVideoChanged(msg);
          respond({ success: true });
          break;

        case "PROCESS_VIDEO":
          respond(await this._processVideo(msg.videoId));
          break;

        case "CHECK_STATUS":
          respond(await this._checkStatus(msg.videoId));
          break;

        case "GET_ACTIVE_VIDEO":
          respond({ success: true, video: this.activeVideo });
          break;

        default:
          respond({ success: false, error: "Unknown message type." });
      }
    } catch (err) {
      console.error("[ClipChat] Message routing error:", err);
      respond({ success: false, error: err.message });
    }
  }

  async _onVideoChanged({ videoId, metadata }) {
    this.activeVideo = { videoId, metadata, updatedAt: Date.now() };

    await chrome.storage.local.set({ activeVideo: this.activeVideo });
    console.log("[ClipChat] Active video updated:", videoId);
  }

  async _processVideo(videoId) {
    try {
      const res = await fetch(`${API_BASE}/process-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? "Processing failed.");

      await chrome.storage.local.set({
        [`status_${videoId}`]: { indexed: true, at: Date.now() },
      });

      return { success: true, data };
    } catch (err) {
      console.error("[ClipChat] processVideo error:", err.message);
      return { success: false, error: err.message };
    }
  }

  async _checkStatus(videoId) {
    try {
      const res  = await fetch(`${API_BASE}/status/${videoId}`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? "Status check failed.");

      return { success: true, indexed: data.indexed };
    } catch (err) {
      console.error("[ClipChat] checkStatus error:", err.message);
      return { success: false, error: err.message };
    }
  }
}

new ClipChatBackground();
