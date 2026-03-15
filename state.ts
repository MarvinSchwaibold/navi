/**
 * XP and leveling logic for Navi.
 *
 * Level formula: level = floor(sqrt(xp / 100))
 *   - Level 1 at 100 XP
 *   - Level 10 at 10,000 XP
 *   - Level 31 at ~100,000 XP
 */

import type { NaviState } from "./types.js";

export function calculateLevel(xp: number): number {
	return Math.floor(Math.sqrt(xp / 100));
}

export function formatXP(xp: number): string {
	if (xp >= 1_000_000) return `${(xp / 1_000_000).toFixed(1)}M`;
	if (xp >= 1_000) return `${(xp / 1_000).toFixed(1)}k`;
	return `${xp}`;
}

export function createDefaultState(): NaviState {
	return { xp: 0, level: 0, totalTokens: 0 };
}

export function addXP(state: NaviState, amount: number): { leveledUp: boolean } {
	state.xp += amount;
	state.totalTokens += amount;
	const newLevel = calculateLevel(state.xp);
	const leveledUp = newLevel > state.level;
	state.level = newLevel;
	return { leveledUp };
}
