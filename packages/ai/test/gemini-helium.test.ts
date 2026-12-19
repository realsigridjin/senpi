import { describe, expect, it } from "vitest";
import {
	requiresToolCallId,
	supportsGoogleStrictToolSampling,
	usesGoogleThinkingLevel,
} from "../src/api/google-shared.ts";
import {
	getGeminiMajorVersion,
	inferGoogleThinkingLevelMap,
	isGoogleGeneration4OrLaterModelId,
	requiresThoughtSignatureReplay,
} from "../src/google-thinking-generation.ts";
import { getModel } from "../src/compat.ts";
import { getSupportedThinkingLevels } from "../src/models.ts";
import type { Model } from "../src/types.ts";

describe("Gemini Helium catalog and generation metadata", () => {
	it("registers gemini-helium across google, google-vertex, and openrouter catalogs", () => {
		const google = getModel("google", "gemini-helium");
		expect(google).toBeDefined();
		expect(google.api).toBe("google-generative-ai");
		expect(google.contextWindow).toBe(1_048_576);
		expect(google.maxTokens).toBe(65_536);
		expect(getSupportedThinkingLevels(google)).toEqual(["minimal", "low", "medium", "high", "xhigh"]);

		const vertex = getModel("google-vertex", "gemini-helium");
		expect(vertex).toBeDefined();
		expect(vertex.api).toBe("google-vertex");
		expect(vertex.contextWindow).toBe(1_048_576);
		expect(vertex.maxTokens).toBe(65_536);
		expect(getSupportedThinkingLevels(vertex)).toEqual(["minimal", "low", "medium", "high", "xhigh"]);

		const openrouter = getModel("openrouter", "google/gemini-helium");
		expect(openrouter).toBeDefined();
		expect(openrouter.api).toBe("openai-completions");
		expect(openrouter.contextWindow).toBe(1_048_576);
		expect(openrouter.maxTokens).toBe(65_536);
		expect(getSupportedThinkingLevels(openrouter)).toEqual(["minimal", "low", "medium", "high", "xhigh"]);
	});

	it("treats gemini-helium as generation 4+ for thought signatures, tool calls, and discrete thinking levels", () => {
		for (const id of ["gemini-helium", "models/gemini-helium", "google/gemini-helium", "google-gemini-helium", "gemini-helium-latest"]) {
			expect(getGeminiMajorVersion(id)).toBe(4);
			expect(requiresThoughtSignatureReplay(id)).toBe(true);
			expect(requiresToolCallId(id)).toBe(true);
			expect(supportsGoogleStrictToolSampling(id)).toBe(true);
		}
		for (const id of ["gemini-helium", "models/gemini-helium", "google/gemini-helium", "gemini-helium-latest"]) {
			expect(isGoogleGeneration4OrLaterModelId(id)).toBe(true);
			expect(usesGoogleThinkingLevel({ id })).toBe(true);
		}
		// Unrelated IDs containing helium without gemini- prefix stay unaffected.
		expect(getGeminiMajorVersion("helium-1")).toBeUndefined();
		expect(isGoogleGeneration4OrLaterModelId("helium-1")).toBe(false);
	});

	it("infers the five-level thinking map for unannotated gemini-helium rows", () => {
		const synthetic: Model<"google-generative-ai"> = {
			id: "gemini-helium",
			name: "Gemini Helium",
			api: "google-generative-ai",
			provider: "google",
			baseUrl: "https://generativelanguage.googleapis.com/v1beta",
			reasoning: true,
			input: ["text", "image"],
			cost: { input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 0 },
			contextWindow: 1_048_576,
			maxTokens: 65_536,
		};
		expect(inferGoogleThinkingLevelMap(synthetic)).toEqual({
			off: null,
			minimal: "minimal",
			low: "low",
			medium: "medium",
			high: "high",
			xhigh: "xhigh",
			max: null,
		});
	});
});
