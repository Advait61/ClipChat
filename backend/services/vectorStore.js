/**
 * ClipChat – Vector Store Service
 * Manages Pinecone vector index creation, querying, and deletion.
 */

import { PineconeStore } from "@langchain/pinecone";
import { Pinecone as PineconeClient } from "@pinecone-database/pinecone";
import { OpenAIEmbeddings } from "@langchain/openai";
import dotenv from "dotenv";

dotenv.config();

const INDEX_WAIT_MS = 10_000; // Time to wait for a new Pinecone index to become ready

export class VectorStoreService {
  constructor() {
    this.embeddings = new OpenAIEmbeddings({
      model: "text-embedding-3-small",
      apiKey: process.env.OPENAI_API_KEY,
    });

    this.pinecone = new PineconeClient({
      apiKey: process.env.PINECONE_API_KEY,
    });

    /** In-memory cache: videoId → PineconeStore */
    this._cache = new Map();
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /** Returns the configured Pinecone index name. */
  get _indexName() {
    return process.env.PINECONE_INDEX ?? "clipchat-index";
  }

  /** Returns the Pinecone namespace for a given video. */
  _namespace(videoId) {
    return `video_${videoId}`;
  }

  /**
   * Ensures the Pinecone index exists, creating it if necessary.
   * @returns {Promise<import("@pinecone-database/pinecone").Index>}
   */
  async _resolveIndex() {
    const { indexes = [] } = await this.pinecone.listIndexes();
    const exists = indexes.some((idx) => idx.name === this._indexName);

    if (!exists) {
      console.log(`[VectorStore] Creating Pinecone index: ${this._indexName}`);
      await this.pinecone.createIndex({
        name: this._indexName,
        dimension: 1536,
        metric: "cosine",
        spec: {
          serverless: { cloud: "aws", region: "us-east-1" },
        },
      });

      console.log(`[VectorStore] Waiting ${INDEX_WAIT_MS / 1000}s for index to be ready…`);
      await new Promise((r) => setTimeout(r, INDEX_WAIT_MS));
    }

    return this.pinecone.index(this._indexName);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Indexes an array of LangChain document chunks under the given video ID.
   */
  async indexChunks(chunks, videoId) {
    const pineconeIndex = await this._resolveIndex();

    const store = await PineconeStore.fromDocuments(chunks, this.embeddings, {
      pineconeIndex,
      namespace: this._namespace(videoId),
      maxConcurrency: 5,
    });

    this._cache.set(videoId, store);
    console.log(`[VectorStore] Indexed ${chunks.length} chunks for video: ${videoId}`);
    return store;
  }

  /**
   * Loads a vector store for a given video (from cache or Pinecone).
   */
  async _loadStore(videoId) {
    if (this._cache.has(videoId)) {
      return this._cache.get(videoId);
    }

    const pineconeIndex = await this._resolveIndex();

    const store = new PineconeStore(this.embeddings, {
      pineconeIndex,
      namespace: this._namespace(videoId),
      maxConcurrency: 5,
    });

    this._cache.set(videoId, store);
    return store;
  }

  /**
   * Returns true if the given video has been indexed in Pinecone.
   */
  async isIndexed(videoId) {
    if (this._cache.has(videoId)) return true;

    try {
      const pineconeIndex = await this._resolveIndex();
      const stats = await pineconeIndex.describeIndexStats();
      const ns = stats.namespaces?.[this._namespace(videoId)];
      return !!(ns && ns.vectorCount > 0);
    } catch (err) {
      console.error("[VectorStore] isIndexed error:", err.message);
      return false;
    }
  }

  /**
   * Performs a maximal marginal relevance search to retrieve diverse, relevant chunks.
   */
  async search(videoId, query, k = 3) {
    const store = await this._loadStore(videoId);

    const results = await store.maxMarginalRelevanceSearch(query, {
      k,
      fetchK: k * 2,
      lambda: 0.7,
    });

    console.log(`[VectorStore] Found ${results.length} relevant chunks for: "${query}"`);
    return results;
  }

  /**
   * Removes all indexed vectors for a given video.
   */
  async removeIndex(videoId) {
    this._cache.delete(videoId);

    const pineconeIndex = await this._resolveIndex();
    await pineconeIndex.namespace(this._namespace(videoId)).deleteAll();

    console.log(`[VectorStore] Removed index for video: ${videoId}`);
  }

  /**
   * Returns a list of all video IDs currently indexed in Pinecone.
   */
  async listIndexedVideos() {
    try {
      const pineconeIndex = await this._resolveIndex();
      const stats = await pineconeIndex.describeIndexStats();

      return Object.keys(stats.namespaces ?? {})
        .filter((ns) => ns.startsWith("video_") && stats.namespaces[ns].vectorCount > 0)
        .map((ns) => ns.replace("video_", ""));
    } catch (err) {
      console.error("[VectorStore] listIndexedVideos error:", err.message);
      return [];
    }
  }

  /** Clears the in-memory store cache (does not affect Pinecone). */
  clearCache() {
    this._cache.clear();
    console.log("[VectorStore] In-memory cache cleared.");
  }
}
