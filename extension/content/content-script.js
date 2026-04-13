/**
 * ClipChat – Content Script
 * Injected into YouTube pages to detect video changes and inject the chat button.
 */

console.log("[ClipChat] Content script active.");

class ClipChatContent {
  constructor() {
    this.currentVideoId  = null;
    this.chatButton      = null;
    this._lastUrl        = location.href;

    this._init();
  }

  _init() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => this._setup());
    } else {
      this._setup();
    }
  }

  _setup() {
    this._observeNavigation();
    this._onPageChange();

    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
      this._handleMessage(msg, respond);
      return true;
    });
  }

  // ── Video detection ────────────────────────────────────────────────────────

  _extractVideoId() {
    const params = new URLSearchParams(window.location.search);
    return params.get("v") ?? null;
  }

  _getVideoMeta() {
    try {
      const title   = document.querySelector("h1.ytd-watch-metadata yt-formatted-string")?.textContent?.trim();
      const channel = document.querySelector("#owner #channel-name a")?.textContent?.trim();
      const views   = document.querySelector("#info .view-count")?.textContent?.trim();

      return {
        title:   title   ?? "Unknown Title",
        channel: channel ?? "Unknown Channel",
        views:   views   ?? "",
        url:     location.href,
      };
    } catch {
      return { title: "Unknown Title", channel: "Unknown Channel", views: "", url: location.href };
    }
  }

  // ── SPA navigation observer ────────────────────────────────────────────────

  _observeNavigation() {
    const observer = new MutationObserver(() => {
      if (location.href !== this._lastUrl) {
        this._lastUrl = location.href;
        this._onPageChange();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  _onPageChange() {
    const newId = this._extractVideoId();

    if (newId && newId !== this.currentVideoId) {
      this.currentVideoId = newId;
      console.log("[ClipChat] Video detected:", newId);

      chrome.runtime.sendMessage({
        type: "VIDEO_CHANGED",
        videoId: newId,
        metadata: this._getVideoMeta(),
      });

      this._injectChatButton();
    }

    if (!newId && this.chatButton) {
      this.chatButton.style.display = "none";
    }
  }

  // ── Chat button injection ──────────────────────────────────────────────────

  _injectChatButton() {
    // Remove any stale button
    this.chatButton?.remove();

    const tryInject = () => {
      const toolbar = document.querySelector("#actions-inner");
      if (toolbar) {
        this._createChatButton(toolbar);
      } else {
        setTimeout(tryInject, 1000);
      }
    };

    tryInject();
  }

  _createChatButton(container) {
    const btn = document.createElement("button");
    btn.id          = "clipchat-btn";
    btn.textContent = "🎬 ClipChat";
    btn.title       = "Ask questions about this video with ClipChat";

    Object.assign(btn.style, {
      display:         "inline-flex",
      alignItems:      "center",
      gap:             "6px",
      padding:         "8px 16px",
      marginLeft:      "8px",
      background:      "#6c63ff",
      color:           "#fff",
      border:          "none",
      borderRadius:    "20px",
      cursor:          "pointer",
      fontSize:        "13px",
      fontWeight:      "600",
      fontFamily:      "inherit",
      transition:      "background 0.2s, transform 0.15s",
      verticalAlign:   "middle",
    });

    btn.addEventListener("mouseenter", () => { btn.style.background = "#574fd6"; btn.style.transform = "scale(1.04)"; });
    btn.addEventListener("mouseleave", () => { btn.style.background = "#6c63ff"; btn.style.transform = "scale(1)"; });
    btn.addEventListener("click",      () => this._openPopup());

    container.appendChild(btn);
    this.chatButton = btn;
  }

  _openPopup() {
    if (!this.currentVideoId) {
      alert("ClipChat: No video detected. Please make sure you are on a YouTube video page.");
      return;
    }

    chrome.runtime.sendMessage({
      type: "OPEN_CHAT",
      videoId: this.currentVideoId,
      metadata: this._getVideoMeta(),
    });

    const w = 420, h = 600;
    window.open(
      chrome.runtime.getURL("popup/popup.html"),
      "clipchat_popup",
      `width=${w},height=${h},left=${screen.width - w},top=0,popup=true`
    );
  }

  // ── Message handler ────────────────────────────────────────────────────────

  _handleMessage(msg, respond) {
    switch (msg.type) {
      case "GET_CURRENT_VIDEO":
        respond({
          success:  true,
          videoId:  this.currentVideoId,
          metadata: this.currentVideoId ? this._getVideoMeta() : null,
        });
        break;

      default:
        respond({ success: false, error: "Unknown message type." });
    }
  }
}

new ClipChatContent();
