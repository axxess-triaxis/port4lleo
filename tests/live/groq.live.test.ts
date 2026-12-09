// Live test: Groq's OpenAI-compatible API, as the bounty verification agent reaches it (src/lib/bounties/agentDeps.ts).
// Skipped unless GROQ_API_KEY is set, so `pnpm test` stays offline. CI runs it with the repository secret in
// .github/workflows/live-groq.yml. It lists models, which spends no tokens.
import OpenAI from "openai";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { DEFAULT_AGENT_MODEL, GROQ_BASE_URL } from "../../src/lib/bounties/agentDeps";

describe.skipIf(!process.env.GROQ_API_KEY)("Groq API (live)", () => {
  it("accepts the key and serves the default agent model", async () => {
    const llm = new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: GROQ_BASE_URL, maxRetries: 2 });
    const ids: string[] = [];
    for await (const model of llm.models.list()) ids.push(model.id);
    expect(ids).toContain(DEFAULT_AGENT_MODEL);
  });
});
