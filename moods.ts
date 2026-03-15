/**
 * Mood state machine for Navi.
 *
 * Moods drive particle behavior, color palette, and status icons.
 * Transitions are triggered by extension events.
 */

import type { Mood, MoodConfig } from "./types.js";

const MOOD_CONFIGS: Record<Mood, MoodConfig> = {
	idle: {
		spawnRate: 1,
		velocityRange: [0.02, 0.08],
		palette: [
			[255, 223, 140], // warm yellow
			[200, 200, 220], // soft silver
			[180, 210, 240], // pale blue
		],
		icon: "●",
		drift: "slow",
	},
	thinking: {
		spawnRate: 3,
		velocityRange: [0.05, 0.15],
		palette: [
			[160, 180, 255], // cool blue
			[200, 160, 255], // lavender
			[140, 200, 220], // teal
		],
		icon: "◐",
		drift: "gather",
	},
	streaming: {
		spawnRate: 5,
		velocityRange: [0.1, 0.25],
		palette: [
			[140, 255, 200], // mint green
			[200, 255, 180], // lime
			[160, 230, 255], // sky blue
		],
		icon: "◑",
		drift: "flow",
	},
	excited: {
		spawnRate: 15,
		velocityRange: [0.15, 0.4],
		palette: [
			[255, 200, 120], // gold
			[255, 150, 180], // pink
			[180, 255, 200], // green
			[200, 180, 255], // purple
		],
		icon: "✦",
		drift: "burst",
	},
	sleeping: {
		spawnRate: 0.2,
		velocityRange: [0.01, 0.03],
		palette: [
			[100, 100, 130], // dim blue-grey
			[80, 80, 110], // dark slate
		],
		icon: "☽",
		drift: "still",
	},
};

export class MoodMachine {
	private _mood: Mood = "idle";
	private excitedTicks = 0;
	private inactivityTicks = 0;

	/** Ticks of excited before auto-transition to idle */
	private static EXCITED_DURATION = 30; // ~3s at 10fps
	/** Ticks of inactivity before sleeping */
	private static SLEEP_THRESHOLD = 1200; // ~2min at 10fps

	get mood(): Mood {
		return this._mood;
	}

	get config(): MoodConfig {
		return MOOD_CONFIGS[this._mood];
	}

	setMood(mood: Mood): void {
		if (mood === this._mood) return;
		this._mood = mood;
		this.excitedTicks = 0;
		if (mood !== "sleeping") {
			this.inactivityTicks = 0;
		}
	}

	/** Call every tick to handle auto-transitions */
	tick(): void {
		this.inactivityTicks++;

		if (this._mood === "excited") {
			this.excitedTicks++;
			if (this.excitedTicks >= MoodMachine.EXCITED_DURATION) {
				this._mood = "idle";
				this.excitedTicks = 0;
			}
		}

		if (
			this._mood === "idle" &&
			this.inactivityTicks >= MoodMachine.SLEEP_THRESHOLD
		) {
			this._mood = "sleeping";
		}
	}

	/** Any activity resets the inactivity counter */
	activity(): void {
		this.inactivityTicks = 0;
		if (this._mood === "sleeping") {
			this._mood = "idle";
		}
	}
}
