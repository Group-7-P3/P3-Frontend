import { browser } from '$app/env';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

export interface HistoryEntry {
	title: string;
	url: string;
}

const STORAGE_KEY = 'nav-history';

class NavigationHistory {
	stack = $state<HistoryEntry[]>([]);
	isGoingBack = false;
	private replaceNextNavigation = false;

	get previous(): HistoryEntry | undefined {
		return this.stack.at(-1);
	}

	restore() {
		if (!browser) return;
		try {
			const raw = sessionStorage.getItem(STORAGE_KEY);
			if (raw) this.stack = JSON.parse(raw);
		} catch {
			// corrupted or unavailable storage: start fresh
		}
	}

	private save() {
		if (!browser) return;
		try {
			sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.stack));
		} catch {
			// storage full or blocked: ignore
		}
	}

	truncate(count: number) {
		this.stack.splice(count);
		this.save();
	}

	markNextNavigationAsReplace() {
		this.replaceNextNavigation = true;
	}

	consumeNextNavigationAsReplace(): boolean {
		const shouldReplace = this.replaceNextNavigation;
		this.replaceNextNavigation = false;
		return shouldReplace;
	}

	async goBack() {
		const target = this.previous;
		if (!target) return;

		this.isGoingBack = true;
		try {
			await goto(resolve(target.url));
		} finally {
			this.isGoingBack = false;
		}
	}

	push(entry: HistoryEntry) {
		if (this.previous?.url !== entry.url) {
			this.stack.push(entry);
			this.save();
		}
	}

	pop(): HistoryEntry | undefined {
		const entry = this.stack.pop();
		this.save();
		return entry;
	}
}

export const navHistory = new NavigationHistory();
