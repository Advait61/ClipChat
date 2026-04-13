/**
 * ClipChat – AI Service
 * Handles text chunking and AI response generation via LangChain + OpenAI.
 */

import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { ChatOpenAI } from "@langchain/openai";
import { PromptTemplate } from "@langchain/core/prompts";

const SYSTEM_PROMPT = `You are ClipChat, an intelligent assistant that answers questions strictly based on YouTube video transcripts.

Instructions:
- Answer only using the provided transcript context.
- Be concise, accurate, and helpful.
- If the answer cannot be found in the context, say: "I couldn't find that information in this video."
- Do not speculate or use outside knowledge.

Context:
{context}

Question: {question}

Answer:`;

export class AIService {
  constructor() {
    this.model = new ChatOpenAI({
      modelName: "gpt-4-turbo-preview",
      temperature: 0.2,
      maxTokens: 512,
    });

    this.promptTemplate = PromptTemplate.fromTemplate(SYSTEM_PROMPT);

    this.splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
      separators: ["\n\n", "\n", " ", ""],
    });
  }

  /**
   * Splits a transcript string into overlapping document chunks.
   * @param {string} transcript
   * @returns {Promise<import("langchain/schema").Document[]>}
   */
  async chunkTranscript(transcript) {
    if (!transcript?.trim()) {
      throw new Error("Cannot chunk an empty transcript.");
    }
    return await this.splitter.createDocuments([transcript]);
  }

  /**
   * Generates a grounded AI answer from retrieved transcript chunks.
   * @param {string} question
   * @param {import("langchain/schema").Document[]} chunks
   * @returns {Promise<string>}
   */
  async generateAnswer(question, chunks) {
    if (!chunks?.length) {
      return "I couldn't find relevant content in this video to answer your question.";
    }

    const context = chunks.map((doc) => doc.pageContent).join("\n\n");

    const formatted = await this.promptTemplate.format({ context, question });
    const response = await this.model.invoke(formatted);

    return response.content;
  }
}


/**
 * Returns a rough token estimate for a transcript string.
 * Useful for logging and debugging chunk sizes.
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  return Math.ceil(text.split(/\s+/).length * 1.3);
}
