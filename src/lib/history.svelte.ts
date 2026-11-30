import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

export interface HistoryEntry {
	title: string;
	url: string;
}

class NavigationHistory {
	stack = $state<HistoryEntry[]>([]);
	isGoingBack = false;

	get previous(): HistoryEntry | undefined {
		return this.stack.at(-1);
	}

	async goBack() {
		const target = this.previous;
		if (!target) return;

		this.isGoingBack = true;
		try {
			await goto(resolve(target.url));
		} catch {
			this.isGoingBack = false;
		}
	}

	push(entry: HistoryEntry) {
		if (this.previous?.url !== entry.url) {
			this.stack.push(entry);
		}
	}

	pop(): HistoryEntry | undefined {
		return this.stack.pop();
	}
}

export const navHistory = new NavigationHistory();
