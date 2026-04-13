/**
 * ClipChat – Popup Controller
 * Manages the extension popup UI, video detection, and chat interactions.
 */

import { APIService } from "../services/api-service.js";

class ClipChatPopup {
  constructor() {
    this.api = new APIService();
    this.videoId = null;
    this.videoMeta = null;
    this.conversationId = null;
    this.isProcessing = false;

    this._bindElements();
    this._bindEvents();
    this._init();
  }

  // ── Setup ──────────────────────────────────────────────────────────────────

  _bindElements() {
    this.titleEl     = document.getElementById("video-title");
    this.channelEl   = document.getElementById("channel-name");
    this.messagesEl  = document.getElementById("messages");
    this.inputEl     = document.getElementById("question-input");
    this.sendBtn     = document.getElementById("send-btn");
    this.loadingEl   = document.getElementById("loading-state");
    this.statusEl    = document.getElementById("status-text");
  }

  _bindEvents() {
    this.sendBtn.addEventListener("click", () => this._handleSend());

    this.inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this._handleSend();
      }
    });
  }

  async _init() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_CURRENT_VIDEO" });

      if (response?.success && response.videoId) {
        this.videoId   = response.videoId;
        this.videoMeta = response.metadata;
        this._updateHeader();
        await this._checkAndProcess();
      } else {
        this._showError("No YouTube video detected on this tab.");
      }
    } catch (err) {
      console.error("[ClipChat] Init error:", err);
      this._showError("Could not connect to the YouTube page. Please refresh and try again.");
    }
  }

  // ── UI helpers ─────────────────────────────────────────────────────────────

  _updateHeader() {
    if (this.videoMeta?.title) {
      this.titleEl.textContent   = this.videoMeta.title;
      this.channelEl.textContent = this.videoMeta.channel ?? "";
    } else {
      this.titleEl.textContent = "YouTube Video";
    }
  }

  _showLoading(message = "Processing…") {
    this.loadingEl.hidden    = false;
    this.statusEl.textContent = message;
    this.sendBtn.disabled    = true;
    this.inputEl.disabled    = true;
  }

  _hideLoading() {
    this.loadingEl.hidden = true;
  }

  _enableChat() {
    this.sendBtn.disabled  = false;
    this.inputEl.disabled  = false;
    this.inputEl.focus();
  }

  _appendMessage(text, role = "bot") {
    const el = document.createElement("div");
    el.classList.add("message", `${role}-message`);
    el.textContent = text;
    this.messagesEl.appendChild(el);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  _showError(message) {
    const el = document.createElement("div");
    el.classList.add("message", "error-message");
    el.textContent = message;
    this.messagesEl.appendChild(el);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  _showRetryButton() {
    const btn = document.createElement("button");
    btn.textContent = "↺ Retry Processing";
    btn.className   = "retry-btn";
    btn.onclick     = () => { btn.remove(); this._processVideo(); };
    this.messagesEl.appendChild(btn);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  // ── Core logic ─────────────────────────────────────────────────────────────

  async _checkAndProcess() {
    try {
      const { indexed } = await this.api.checkStatus(this.videoId);

      if (indexed) {
        this._hideLoading();
        this._enableChat();
        this._appendMessage("Video already indexed — go ahead and ask anything! 🎬", "bot");
      } else {
        await this._processVideo();
      }
    } catch (err) {
      console.error("[ClipChat] Status check error:", err);
      this._showError("Failed to check video status. Please try again.");
    }
  }

  async _processVideo() {
    this.isProcessing = true;
    this._showLoading("Fetching & indexing transcript…");

    try {
      const result = await this.api.processVideo(this.videoId);

      if (result.success) {
        this._hideLoading();
        this._enableChat();
        this._appendMessage(
          `Ready! Indexed ${result.chunkCount ?? "all"} transcript chunks. Ask me anything about this video.`,
          "bot"
        );
      } else {
        throw new Error(result.error ?? "Processing failed.");
      }
    } catch (err) {
      console.error("[ClipChat] Process error:", err);
      this._hideLoading();
      this._showError(err.message ?? "Failed to process this video's transcript.");
      this._showRetryButton();
    } finally {
      this.isProcessing = false;
    }
  }

  async _handleSend() {
    const question = this.inputEl.value.trim();
    if (!question || this.isProcessing) return;

    this._appendMessage(question, "user");
    this.inputEl.value    = "";
    this.sendBtn.disabled = true;

    try {
      const result = await this.api.ask(this.videoId, question, this.conversationId);
      this.conversationId = result.conversationId;
      this._appendMessage(result.answer, "bot");
    } catch (err) {
      console.error("[ClipChat] Chat error:", err);
      this._showError("Something went wrong. Please try again.");
    } finally {
      this.sendBtn.disabled = false;
      this.inputEl.focus();
    }
  }
}

document.addEventListener("DOMContentLoaded", () => new ClipChatPopup());
