/**
 * Shared types for the Navi companion extension.
 */

export type Mood = "idle" | "thinking" | "streaming" | "excited" | "sleeping";

export interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	maxLife: number;
	char: string;
	color: [number, number, number];
}

export interface NaviState {
	xp: number;
	level: number;
	totalTokens: number;
}

export interface Headline {
	source: "WK" | "HN" | "RS";
	text: string;
	meta?: string;
}

export interface MoodConfig {
	spawnRate: number;
	velocityRange: [number, number];
	palette: [number, number, number][];
	icon: string;
	drift: "slow" | "gather" | "flow" | "burst" | "still";
}
