import "server-only";
import { PayPalAgentToolkit } from "@paypal/agent-toolkit/openai";
import OpenAI from "openai";
import { requirePayPal } from "@/lib/paypal/config";
import { GROQ_BASE_URL, GROQ_DEFAULT_MODEL_ID } from "@/lib/suite-kit/models";
import type { PayPalToolkitLike } from "./agent";

/**
 * Real dependencies for the verification agent: Groq's free tier through its
 * OpenAI-compatible API (founder decision: free models) and the PayPal Agent Toolkit
 * limited to one read-only action, orders.get.
 *
 * The Groq endpoint and default model come from the AXXESS Suite kit (src/lib/suite-kit/, plan
 * step 18), so every suite product starts from the same Groq defaults. BOUNTY_AGENT_MODEL still
 * overrides the model.
 */

export { GROQ_BASE_URL };
export const DEFAULT_AGENT_MODEL = GROQ_DEFAULT_MODEL_ID;

export function agentDeps(env: Record<string, string | undefined> = process.env) {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new Error("GROQ_API_KEY is not set: the verification agent needs it");
  const cfg = requirePayPal(env);
  const paypal = new PayPalAgentToolkit({
    clientId: cfg.clientId,
    clientSecret: cfg.clientSecret,
    configuration: { actions: { orders: { get: true } }, context: { sandbox: !cfg.live } },
  });
  return {
    llm: new OpenAI({ apiKey, baseURL: GROQ_BASE_URL, maxRetries: 2 }),
    model: env.BOUNTY_AGENT_MODEL?.trim() || DEFAULT_AGENT_MODEL,
    paypal: paypal as unknown as PayPalToolkitLike,
  };
}
