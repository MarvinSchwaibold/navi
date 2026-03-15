/**
 * Navi — Pi Terminal Companion Extension
 *
 * A living, breathing widget that sits below the editor with:
 * - Unicode particle field driven by mood state
 * - Mood state machine (idle/thinking/streaming/excited/sleeping)
 * - Headline feeds (Wikipedia, Hacker News, RSS)
 * - XP leveling based on token burn
 *
 * Usage: pi -e ~/.pi/extensions/navi/index.ts
 */

import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";
import { HeadlineFetcher } from "./headlines.js";
import { MoodMachine } from "./moods.js";
import { NaviComponent } from "./navi-component.js";
import { addXP, createDefaultState, formatXP } from "./state.js";
import type { NaviState } from "./types.js";

export default function naviExtension(pi: ExtensionAPI): void {
	const moodMachine = new MoodMachine();
	const headlines = new HeadlineFetcher();
	const state: NaviState = createDefaultState();
	let visible = true;
	let component: (NaviComponent & { dispose?(): void }) | null = null;

	function updateStatus(ctx: ExtensionContext): void {
		if (!visible) {
			ctx.ui.setStatus("navi", undefined);
			return;
		}
		const icon = moodMachine.config.icon;
		ctx.ui.setStatus("navi", `${icon} Lvl ${state.level} · ${formatXP(state.xp)}`);
	}

	function showWidget(ctx: ExtensionContext): void {
		if (!ctx.hasUI) return;

		ctx.ui.setWidget(
			"navi",
			(tui, _theme) => {
				component = new NaviComponent(tui, moodMachine, headlines, () => state);
				return component;
			},
			{ placement: "belowEditor" },
		);
		updateStatus(ctx);
	}

	function hideWidget(ctx: ExtensionContext): void {
		if (component) {
			component.dispose?.();
			component = null;
		}
		ctx.ui.setWidget("navi", undefined);
		ctx.ui.setStatus("navi", undefined);
	}

	// --- Command: /navi to toggle ---
	pi.registerCommand("navi", {
		description: "Toggle Navi companion visibility",
		handler: async (_args, ctx) => {
			visible = !visible;
			if (visible) {
				showWidget(ctx);
				ctx.ui.notify("Navi appeared ✦");
			} else {
				hideWidget(ctx);
				ctx.ui.notify("Navi is hiding…");
			}
		},
	});

	// --- Event wiring ---

	// Agent starts thinking
	pi.on("agent_start", async (_event, ctx) => {
		moodMachine.activity();
		moodMachine.setMood("thinking");
		updateStatus(ctx);
	});

	// Streaming tokens → mood: streaming + XP
	pi.on("message_update", async (event, ctx) => {
		const ame = event.assistantMessageEvent;
		if (ame.type === "text_delta") {
			moodMachine.activity();
			if (moodMachine.mood !== "streaming") {
				moodMachine.setMood("streaming");
			}
			// Each text delta ≈ 1 token of XP
			const { leveledUp } = addXP(state, 1);
			if (leveledUp) {
				moodMachine.setMood("excited");
				ctx.ui.notify(`★ Navi leveled up to ${state.level}!`);
			}
			updateStatus(ctx);
		}
	});

	// Agent done → excited briefly, then idle
	pi.on("agent_end", async (_event, ctx) => {
		moodMachine.activity();
		moodMachine.setMood("excited");
		updateStatus(ctx);
	});

	// Persist state at end of each turn
	pi.on("turn_end", async () => {
		pi.appendEntry("navi-state", {
			xp: state.xp,
			level: state.level,
			totalTokens: state.totalTokens,
		});
	});

	// Restore state on session start/resume
	pi.on("session_start", async (_event, ctx) => {
		// Restore persisted state
		const entries = ctx.sessionManager.getEntries();
		const naviEntry = entries
			.filter(
				(e: { type: string; customType?: string }) =>
					e.type === "custom" && e.customType === "navi-state",
			)
			.pop() as { data?: NaviState } | undefined;

		if (naviEntry?.data) {
			state.xp = naviEntry.data.xp ?? 0;
			state.level = naviEntry.data.level ?? 0;
			state.totalTokens = naviEntry.data.totalTokens ?? 0;
		}

		// Start headline fetching (don't block startup)
		headlines.init().catch(() => {});

		// Show widget
		if (visible) {
			showWidget(ctx);
		}
	});

	// Cleanup on shutdown
	pi.on("session_shutdown", async () => {
		if (component) {
			component.dispose?.();
			component = null;
		}
		headlines.dispose();
	});
}
