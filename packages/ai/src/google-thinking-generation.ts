import type { Api, Model, ThinkingLevelMap } from "./types.ts";

// `gemini` may follow a vendor prefix or path segment (`google-gemini-4-neon`, `models/gemini-3-pro`).
// Gemini Helium is a Generation 4+ successor to Gemini 4 Hydrogen whose id carries no numeric major version.
// Keep one unified matcher across major-version, generation-4+, and thinking-level inference checks.
const GEMINI_HELIUM_ID = /(?:^|[^a-z0-9])gemini(?:-live)?-helium(?:$|[^a-z0-9])/;

export function getGeminiMajorVersion(modelId: string): number | undefined {
	const lower = modelId.toLowerCase();
	const match = lower.match(/(?:^|[^a-z0-9])gemini(?:-live)?-(\d+)/);
	if (match) return Number.parseInt(match[1], 10);
	if (GEMINI_HELIUM_ID.test(lower)) return 4;
	return undefined;
}

/**
 * Gemini 3+ strictly validates replayed tool calls: the first functionCall part of every replayed
 * step must carry the thoughtSignature the model returned, or the API answers
 * 400 "Function call is missing a thought_signature in functionCall parts" (Vertex and AI
 * Studio both; enforced even at MINIMAL thinking). See:
 * https://docs.cloud.google.com/vertex-ai/generative-ai/docs/thought-signatures
 */
export function requiresThoughtSignatureReplay(modelId: string): boolean {
	const geminiMajorVersion = getGeminiMajorVersion(modelId);
	return geminiMajorVersion !== undefined && geminiMajorVersion >= 3;
}

const GOOGLE_THINKING_APIS: Api[] = ["google-generative-ai", "google-vertex"];

/**
 * Generation 4 and later of this provider's models accept only the discrete low, medium and high
 * levels: a token budget, `minimal`, or turning thinking off is rejected with HTTP 400 (senpi#3292).
 */
const GENERATION_4_THINKING_LEVEL_MAP: ThinkingLevelMap = {
	off: null,
	minimal: null,
	low: "low",
	medium: "medium",
	high: "high",
	xhigh: null,
	max: null,
};

/** Gemini Helium supports five discrete thinking levels: minimal, low, medium, high, and xhigh. */
const GEMINI_HELIUM_THINKING_LEVEL_MAP: ThinkingLevelMap = {
	off: null,
	minimal: "minimal",
	low: "low",
	medium: "medium",
	high: "high",
	xhigh: "xhigh",
	max: null,
};

/** A complete id or a `models/`-style namespace, generation 4 or later, then the end or a `-` suffix. */
const GENERATION_4_ID = /(?:^|\/)gemini-(?:[4-9]|[1-9]\d)(?:\.\d+)?(?:-|$)/;

export function isGoogleGeneration4OrLaterModelId(modelId: string): boolean {
	const lower = modelId.toLowerCase();
	return GENERATION_4_ID.test(lower) || GEMINI_HELIUM_ID.test(lower);
}

/** The level map for a generation-4-or-later row that ships none; generated metadata always wins. */
export function inferGoogleThinkingLevelMap<TApi extends Api>(model: Model<TApi>): ThinkingLevelMap | undefined {
	if (model.thinkingLevelMap !== undefined) return model.thinkingLevelMap;
	if (GOOGLE_THINKING_APIS.includes(model.api)) {
		if (GEMINI_HELIUM_ID.test(model.id.toLowerCase())) {
			return GEMINI_HELIUM_THINKING_LEVEL_MAP;
		}
		if (isGoogleGeneration4OrLaterModelId(model.id)) {
			return GENERATION_4_THINKING_LEVEL_MAP;
		}
	}
	return undefined;
}
