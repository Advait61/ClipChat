# 🎬 ClipChat – YouTube AI Assistant

> Ask questions about any YouTube video and get instant, grounded answers — powered by AI.

ClipChat is a Chrome extension + Node.js backend that lets you have a natural conversation with any YouTube video. It extracts the video transcript, indexes it using vector embeddings, and answers your questions using OpenAI — without hallucinating content that isn't in the video.

---

## ✨ Features

- **Ask anything** – Get precise answers from any YouTube video transcript
- **Context-aware** – AI answers are grounded strictly in the video content
- **Auto-detection** – Automatically detects the current video when you open the popup
- **One-click indexing** – Transcript is fetched and indexed automatically on first use
- **Session memory** – Conversations are tracked within each session
- **Clean UI** – Minimal, distraction-free popup interface with smooth animations
- **Rate limited & secured** – Backend uses Helmet, CORS, and rate limiting out of the box

---

## 🏗️ Architecture

```
┌─────────────────────────┐        ┌──────────────────────────────────┐
│   Chrome Extension      │        │         Node.js Backend           │
│  ┌─────────────────┐    │  HTTP  │  ┌────────────────────────────┐   │
│  │  Popup (UI)     │◄───┼───────►│  │  Express REST API          │   │
│  ├─────────────────┤    │        │  ├────────────────────────────┤   │
│  │  Content Script │    │        │  │  TranscriptService (YT)    │   │
│  ├─────────────────┤    │        │  ├────────────────────────────┤   │
│  │  Background SW  │    │        │  │  VectorStoreService (Pine) │   │
│  └─────────────────┘    │        │  ├────────────────────────────┤   │
└─────────────────────────┘        │  │  AIService (LangChain/GPT) │   │
                                   │  └────────────────────────────┘   │
                                   └──────────────────────────────────┘
```

**Flow:**
1. Content script detects the YouTube video and notifies the popup
2. Popup calls backend to process the video (fetch transcript → chunk → embed → store in Pinecone)
3. When you ask a question, the backend retrieves the most relevant chunks using MMR search
4. OpenAI GPT-4 generates a grounded answer from those chunks

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- An [OpenAI API key](https://platform.openai.com/account/api-keys)
- A [Pinecone](https://www.pinecone.io/) account and API key
- Google Chrome (or any Chromium-based browser)

---

### 1. Clone the repository

```bash
git clone https://github.com/Advait61/clipchat.git
cd clipchat
```

---

### 2. Set up the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` and fill in your keys:

```env
OPENAI_API_KEY=sk-...
PINECONE_API_KEY=...
PINECONE_INDEX=clipchat-index
PORT=3000
NODE_ENV=development
```

Start the server:

```bash
npm run dev      # development (with hot-reload via nodemon)
# or
npm start        # production
```

The API will be available at `http://localhost:3000`. You can verify it's running at:

```
http://localhost:3000/health
```

---

### 3. Load the Chrome extension

1. Open Chrome and navigate to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder from this repo

The ClipChat extension will appear in your toolbar.

---

## 🧪 Usage

1. Navigate to any YouTube video with subtitles enabled
2. Click the **ClipChat** extension icon in your toolbar (or the **🎬 ClipChat** button injected into the YouTube page)
3. Wait a few seconds while the transcript is indexed (first time only per video)
4. Start asking questions!

**Example questions:**
- *"What are the main points covered in this video?"*
- *"What did they say about machine learning at minute 5?"*
- *"Summarize the conclusion of this video."*

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/chat/process-video` | Fetch & index a video transcript |
| `POST` | `/api/chat/ask` | Ask a question about a video |
| `GET`  | `/api/chat/status/:videoId` | Check if a video is indexed |
| `DELETE` | `/api/chat/video/:videoId` | Remove a video's index |
| `GET`  | `/health` | Health check |

### POST `/api/chat/process-video`
```json
{ "videoId": "dQw4w9WgXcQ" }
```

### POST `/api/chat/ask`
```json
{
  "videoId": "dQw4w9WgXcQ",
  "question": "What is this video about?",
  "conversationId": "conv_123"
}
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Extension | Chrome Manifest V3, Vanilla JS |
| Backend | Node.js, Express 5 |
| AI / LLM | OpenAI GPT-4 Turbo via LangChain |
| Embeddings | OpenAI `text-embedding-3-small` |
| Vector DB | Pinecone (serverless) |
| Transcript | LangChain YoutubeLoader |
| Security | Helmet, CORS, express-rate-limit |

---

## 📁 Project Structure

```
clipchat/
├── backend/
│   ├── controllers/
│   │   └── chat.js           # Route handlers
│   ├── services/
│   │   ├── ai.js             # LangChain + OpenAI logic
│   │   ├── transcript.js     # YouTube transcript fetching
│   │   └── vectorStore.js    # Pinecone vector operations
│   ├── server.js             # Express app entry point
│   ├── .env.example
│   └── package.json
│
└── extension/
    ├── background/
    │   └── background.js     # Service worker
    ├── content/
    │   └── content-script.js # YouTube page integration
    ├── popup/
    │   ├── popup.html
    │   ├── popup.css
    │   └── popup.js
    ├── services/
    │   └── api-service.js    # Backend API wrapper
    └── manifest.json
```

---

## ⚙️ Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `OPENAI_API_KEY` | Your OpenAI secret key | — |
| `PINECONE_API_KEY` | Your Pinecone API key | — |
| `PINECONE_INDEX` | Pinecone index name | `clipchat-index` |
| `PORT` | Backend server port | `3000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins (production) | — |

---

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-idea`)
3. Commit your changes
4. Open a pull request

---

## 👤 Author

**Advait Kalpande**
- GitHub: [@Advait61](https://github.com/Advait61)
- Email: advaitkalpande926@gmail.com

---

## 📝 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
