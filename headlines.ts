/**
 * Background headline fetchers for Navi.
 *
 * Pulls from Wikipedia random articles, Hacker News top stories,
 * and a curated set of RSS feeds. Rotates display every 8 seconds.
 */

import type { Headline } from "./types.js";

/** Fetch with timeout and silent failure */
async function safeFetch(url: string, timeoutMs = 5000): Promise<string | null> {
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		const res = await fetch(url, { signal: controller.signal });
		clearTimeout(timer);
		if (!res.ok) return null;
		return await res.text();
	} catch {
		return null;
	}
}

async function fetchWikipedia(): Promise<Headline[]> {
	const url =
		"https://en.wikipedia.org/w/api.php?action=query&generator=random&grnnamespace=0&grnlimit=5&prop=extracts&exchars=80&exintro=true&explaintext=true&format=json&origin=*";
	const body = await safeFetch(url);
	if (!body) return [];
	try {
		const data = JSON.parse(body);
		const pages = data?.query?.pages;
		if (!pages) return [];
		return Object.values(pages).map((p: any) => ({
			source: "WK" as const,
			text: p.title ?? "Unknown",
			meta: (p.extract ?? "").replace(/\n/g, " ").slice(0, 60),
		}));
	} catch {
		return [];
	}
}

async function fetchHackerNews(): Promise<Headline[]> {
	const idsBody = await safeFetch("https://hacker-news.firebaseio.com/v0/topstories.json");
	if (!idsBody) return [];
	try {
		const ids: number[] = JSON.parse(idsBody);
		const top5 = ids.slice(0, 5);
		const items = await Promise.all(
			top5.map(async (id) => {
				const itemBody = await safeFetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
				if (!itemBody) return null;
				return JSON.parse(itemBody);
			}),
		);
		return items
			.filter((item): item is any => item !== null && item.title)
			.map((item) => ({
				source: "HN" as const,
				text: item.title,
				meta: `▲${item.score ?? 0} · @${item.by ?? "?"}`,
			}));
	} catch {
		return [];
	}
}

const RSS_FEEDS = [
	"https://simonwillison.net/atom/everything/",
	"https://daringfireball.net/feeds/main",
	"https://blog.jim-nielsen.com/feed.xml",
	"https://www.baldurbjarnason.com/feed.xml",
	"https://macwright.com/rss.xml",
	"https://jvns.ca/atom.xml",
	"https://danluu.com/atom.xml",
	"https://rachelbythebay.com/w/atom.xml",
];

async function fetchRSS(): Promise<Headline[]> {
	const feedUrl = RSS_FEEDS[Math.floor(Math.random() * RSS_FEEDS.length)];
	const body = await safeFetch(feedUrl);
	if (!body) return [];
	try {
		// Simple regex extraction — good enough for Atom/RSS titles
		const titles: string[] = [];
		const titleRegex = /<title[^>]*>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/gi;
		let match: RegExpExecArray | null;
		while ((match = titleRegex.exec(body)) !== null && titles.length < 6) {
			const title = match[1].trim();
			if (title && !title.includes("<?") && title.length > 3) {
				titles.push(title);
			}
		}
		// Skip first title (usually the feed name)
		const domain = new URL(feedUrl).hostname.replace("www.", "");
		return titles.slice(1, 6).map((t) => ({
			source: "RS" as const,
			text: t,
			meta: domain,
		}));
	} catch {
		return [];
	}
}

export class HeadlineFetcher {
	private wk: Headline[] = [];
	private hn: Headline[] = [];
	private rs: Headline[] = [];
	private rotationIndex = 0;
	private fetchInterval: ReturnType<typeof setInterval> | null = null;

	async init(): Promise<void> {
		// Fire all fetchers in parallel, don't block on failure
		await Promise.allSettled([
			fetchWikipedia().then((h) => { this.wk = h; }),
			fetchHackerNews().then((h) => { this.hn = h; }),
			fetchRSS().then((h) => { this.rs = h; }),
		]);

		// Refresh every 5 minutes
		this.fetchInterval = setInterval(async () => {
			await Promise.allSettled([
				fetchWikipedia().then((h) => { this.wk = h; }),
				fetchHackerNews().then((h) => { this.hn = h; }),
				fetchRSS().then((h) => { this.rs = h; }),
			]);
		}, 5 * 60 * 1000);
	}

	/** Get current set of 3 headlines (one per source), cycling through available */
	getCurrentHeadlines(): [Headline | null, Headline | null, Headline | null] {
		const wk = this.wk.length > 0 ? this.wk[this.rotationIndex % this.wk.length] : null;
		const hn = this.hn.length > 0 ? this.hn[this.rotationIndex % this.hn.length] : null;
		const rs = this.rs.length > 0 ? this.rs[this.rotationIndex % this.rs.length] : null;
		return [wk, hn, rs];
	}

	/** Advance rotation (call every ~8 seconds / 80 ticks at 10fps) */
	rotate(): void {
		this.rotationIndex++;
	}

	dispose(): void {
		if (this.fetchInterval) {
			clearInterval(this.fetchInterval);
			this.fetchInterval = null;
		}
	}
}
