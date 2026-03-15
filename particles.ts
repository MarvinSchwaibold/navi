/**
 * Unicode particle system for Navi.
 *
 * Spawns particles with mood-dependent behavior, simulates physics,
 * and renders to a 2D grid of ANSI-colored characters.
 */

import type { MoodConfig, Particle } from "./types.js";

const CHARS = ["·", "○", "✦", "☽", "✶", "※", "◊", "⊹", "✧", "⊕"];

export class ParticleSystem {
	private particles: Particle[] = [];
	private spawnAccumulator = 0;

	/** Max particles to prevent unbounded growth */
	private static MAX_PARTICLES = 60;

	spawn(config: MoodConfig, fieldWidth: number, fieldHeight: number): void {
		this.spawnAccumulator += config.spawnRate;

		while (this.spawnAccumulator >= 1 && this.particles.length < ParticleSystem.MAX_PARTICLES) {
			this.spawnAccumulator -= 1;
			const [vMin, vMax] = config.velocityRange;
			const color = config.palette[Math.floor(Math.random() * config.palette.length)];
			const char = CHARS[Math.floor(Math.random() * CHARS.length)];

			let x: number, y: number, vx: number, vy: number;

			switch (config.drift) {
				case "slow":
					x = Math.random() * fieldWidth;
					y = Math.random() * fieldHeight;
					vx = (Math.random() - 0.5) * vMax;
					vy = (Math.random() - 0.5) * vMax * 0.5;
					break;
				case "gather": {
					// Spawn at edges, drift toward center
					const edge = Math.random();
					if (edge < 0.25) { x = 0; y = Math.random() * fieldHeight; }
					else if (edge < 0.5) { x = fieldWidth - 1; y = Math.random() * fieldHeight; }
					else if (edge < 0.75) { x = Math.random() * fieldWidth; y = 0; }
					else { x = Math.random() * fieldWidth; y = fieldHeight - 1; }
					const cx = fieldWidth / 2, cy = fieldHeight / 2;
					const angle = Math.atan2(cy - y, cx - x);
					const speed = vMin + Math.random() * (vMax - vMin);
					vx = Math.cos(angle) * speed;
					vy = Math.sin(angle) * speed;
					break;
				}
				case "flow":
					// Left-to-right flow
					x = -1;
					y = Math.random() * fieldHeight;
					vx = vMin + Math.random() * (vMax - vMin);
					vy = (Math.random() - 0.5) * vMin;
					break;
				case "burst":
					// Burst from center
					x = fieldWidth / 2 + (Math.random() - 0.5) * 4;
					y = fieldHeight / 2 + (Math.random() - 0.5) * 2;
					const angle2 = Math.random() * Math.PI * 2;
					const speed2 = vMin + Math.random() * (vMax - vMin);
					vx = Math.cos(angle2) * speed2;
					vy = Math.sin(angle2) * speed2;
					break;
				case "still":
					x = Math.random() * fieldWidth;
					y = Math.random() * fieldHeight;
					vx = (Math.random() - 0.5) * vMax * 0.3;
					vy = (Math.random() - 0.5) * vMax * 0.3;
					break;
			}

			const life = 30 + Math.floor(Math.random() * 60); // 3-9 seconds at 10fps
			this.particles.push({ x, y, vx, vy, life, maxLife: life, char, color });
		}
	}

	update(fieldWidth: number, fieldHeight: number): void {
		for (let i = this.particles.length - 1; i >= 0; i--) {
			const p = this.particles[i];
			p.x += p.vx;
			p.y += p.vy;
			p.life--;

			// Remove dead or out-of-bounds particles
			if (p.life <= 0 || p.x < -2 || p.x > fieldWidth + 2 || p.y < -1 || p.y > fieldHeight + 1) {
				this.particles.splice(i, 1);
			}
		}
	}

	render(width: number, height: number): string[] {
		// Initialize empty grid
		const grid: (Particle | null)[][] = [];
		for (let y = 0; y < height; y++) {
			grid.push(new Array(width).fill(null));
		}

		// Place particles on grid
		for (const p of this.particles) {
			const gx = Math.round(p.x);
			const gy = Math.round(p.y);
			if (gx >= 0 && gx < width && gy >= 0 && gy < height) {
				grid[gy][gx] = p;
			}
		}

		// Render grid to ANSI strings
		const lines: string[] = [];
		for (let y = 0; y < height; y++) {
			let line = "";
			for (let x = 0; x < width; x++) {
				const p = grid[y][x];
				if (p) {
					// Fade based on remaining life
					const fade = Math.min(1, p.life / (p.maxLife * 0.3));
					const [r, g, b] = p.color;
					const fr = Math.floor(r * fade);
					const fg = Math.floor(g * fade);
					const fb = Math.floor(b * fade);
					line += `\x1b[38;2;${fr};${fg};${fb}m${p.char}\x1b[0m`;
				} else {
					line += " ";
				}
			}
			lines.push(line);
		}
		return lines;
	}

	clear(): void {
		this.particles = [];
		this.spawnAccumulator = 0;
	}
}
