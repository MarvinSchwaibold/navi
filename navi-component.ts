/**
 * Navi TUI Component
 *
 * Renders the particle field, status bar, and headline ticker
 * as a persistent widget below the editor.
 */

import type { Component, TUI } from "@mariozechner/pi-tui";
import { truncateToWidth, visibleWidth } from "@mariozechner/pi-tui";
import type { HeadlineFetcher } from "./headlines.js";
import type { MoodMachine } from "./moods.js";
import { ParticleSystem } from "./particles.js";
import { formatXP } from "./state.js";
import type { Headline, NaviState } from "./types.js";

const FIELD_HEIGHT = 4;
const ROTATION_TICKS = 80; // ~8 seconds at 10fps

export class NaviComponent implements Component {
	private particles = new ParticleSystem();
	private interval: ReturnType<typeof setInterval> | null = null;
	private tickCount = 0;
	private lastWidth = 60;

	constructor(
		private tui: TUI,
		private moodMachine: MoodMachine,
		private headlines: HeadlineFetcher,
		private getState: () => NaviState,
	) {
		this.startLoop();
	}

	private startLoop(): void {
		this.interval = setInterval(() => {
			const config = this.moodMachine.config;
			const fieldWidth = Math.max(10, this.lastWidth - 2);

			// Spawn + update particles using last known width
			this.particles.spawn(config, fieldWidth, FIELD_HEIGHT);
			this.particles.update(fieldWidth, FIELD_HEIGHT);

			// Mood auto-transitions
			this.moodMachine.tick();

			// Rotate headlines
			this.tickCount++;
			if (this.tickCount % ROTATION_TICKS === 0) {
				this.headlines.rotate();
			}

			this.tui.requestRender();
		}, 100); // 10 FPS
	}

	render(width: number): string[] {
		this.lastWidth = width;

		const state = this.getState();
		const config = this.moodMachine.config;
		const fieldWidth = Math.max(10, width - 2); // 1 char border each side

		const lines: string[] = [];

		// --- Line 1: Top border with level + mood + XP ---
		const levelStr = `★-${String(state.level).padStart(2, "0")}`;
		const moodIcon = config.icon;
		const xpStr = `Lvl ${state.level} · ${formatXP(state.xp)}`;
		const topLeft = `${levelStr} — ${moodIcon} — )`;
		const topRight = `> ${xpStr}`;
		const usedWidth = visibleWidth(topLeft) + visibleWidth(topRight) + 4; // 2 spaces each side of dashes
		const dashCount = Math.max(1, width - usedWidth);
		const topBorder = `\x1b[2m${topLeft}  ${"─".repeat(dashCount)}  ${topRight}\x1b[0m`;
		lines.push(clamp(topBorder, width));

		// --- Lines 2-5: Particle field ---
		const fieldLines = this.particles.render(fieldWidth, FIELD_HEIGHT);
		for (const fl of fieldLines) {
			// Border chars are 1 column each, field content is fieldWidth
			lines.push(clamp(`\x1b[2m│\x1b[0m${fl}\x1b[2m│\x1b[0m`, width));
		}

		// --- Line 6: Bottom border ---
		lines.push(`\x1b[2m${"─".repeat(width)}\x1b[0m`);

		// --- Lines 7-9: Headlines ---
		const [wk, hn, rs] = this.headlines.getCurrentHeadlines();
		lines.push(clamp(formatHeadline("》WK", wk, width), width));
		lines.push(clamp(formatHeadline("✦ HN", hn, width), width));
		lines.push(clamp(formatHeadline("≈ RS", rs, width), width));

		return lines;
	}

	invalidate(): void {
		// No cached state to clear — we re-render every frame
	}

	dispose(): void {
		if (this.interval) {
			clearInterval(this.interval);
			this.interval = null;
		}
		this.particles.clear();
	}
}

function formatHeadline(prefix: string, headline: Headline | null, maxWidth: number): string {
	if (!headline) {
		return clamp(`\x1b[2m${prefix}  …\x1b[0m`, maxWidth);
	}
	const meta = headline.meta ? ` · ${headline.meta}` : "";
	const full = `\x1b[2m${prefix}  ${headline.text}${meta}\x1b[0m`;
	return clamp(full, maxWidth);
}

/** Ensure a line never exceeds the terminal width (TUI crashes if it does) */
function clamp(line: string, width: number): string {
	if (visibleWidth(line) > width) {
		return truncateToWidth(line, width);
	}
	return line;
}
