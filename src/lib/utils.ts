import { resolve } from '$app/paths';
import type { LogType } from './types';

export { cn } from 'cn';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChild<T> = T extends { child?: any } ? Omit<T, 'child'> : T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type WithoutChildren<T> = T extends { children?: any } ? Omit<T, 'children'> : T;
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };

export function stringToHex(str: string): string {
	const len = str.length;
	const rgb: [number, number, number] = [0, 0, 0];
	for (let i = 0; i < len; i++) {
		const b = i % 3;
		let c = ((str.charCodeAt(i) & 0x1f) / 31) * 255;
		c = rgb[b] + c;
		if (c > 255) c -= 255;
		rgb[b] = c;
	}

	return '#' + rgb.map((val) => Math.round(val).toString(16).padStart(2, '0')).join('');
}

export function wordsToTitleCase<T extends string | string[] | null>(input: T): T {
	if (input == null) {
		return (Array.isArray(input) ? [] : '') as T;
	}
	const transform = (str: string) =>
		str
			.replace(/([a-z])([A-Z])/g, '$1 $2')
			.replace(/[-_]+/g, '')
			.replace(/\b\w/g, (c) => c.toUpperCase());

	/*
	 * Export function that uses a generic T as string and string[] inputs
	 * It takes all strings and splits words apart and makes them uppercase
	 * It also takes words like customerid and makes them 'Customer Id'
	 */
	return (Array.isArray(input) ? input.map(transform) : transform(input)) as T;
}

export function camelToTitleCase(str: string) {
	const result = str.replace(/([A-Z])/g, ' $1').replace(/^./, (match) => match.toUpperCase());

	return result
		.replace(/\bId\b/g, 'ID')
		.replace(/\bApi\b/g, 'API')
		.replace(/\bUrl\b/g, 'URL');
}

export function isString(value: unknown): value is string {
	return typeof value === 'string';
}

export function trim(value: string) {
	return value.trim();
}

export function isNotEmptyStr(value: string) {
	return value !== '';
}

export function stringCheckTrim(value: unknown) {
	if (isString(value)) {
		const check = trim(value);
		if (isNotEmptyStr(check)) return check;
	}
	return null;
}

export function stringCheck(value: unknown) {
	if (isString(value)) {
		const check = trim(value);
		if (isNotEmptyStr(check)) return value;
	}
	return null;
}

export const groupRules = [
	{
		id: 'uppercase',
		label: 'An uppercase letter',
		test: (pw: string) => /[A-Z]/.test(pw)
	},
	{
		id: 'lowercase',
		label: 'A lowercase letter',
		test: (pw: string) => /[a-z]/.test(pw)
	},
	{
		id: 'number',
		label: 'A number',
		test: (pw: string) => /[0-9]/.test(pw)
	},
	{
		id: 'symbol',
		label: 'A symbol',
		test: (pw: string) => /[^A-Za-z0-9]/.test(pw)
	}
];

export function snakeToTitleCase(str: string | null) {
	if (!str) return '';
	return str.replace(/^_*(.)|_+(.)/g, (_, c, d) => (c ? c.toUpperCase() : ' ' + d.toUpperCase()));
}

export function isTimestamp(value: string): boolean {
	return /At$|Date$|Time$/i.test(value);
}

/**
 * Turns a YYYY-MM-DD param into the start or end of that day, or undefined if invalid.
 */
export function dayBound(value: string | null, endOfDay: boolean) {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
	const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00'}`);
	if (isNaN(date.getTime())) return undefined;

	const [year, month, day] = value.split('-').map(Number);
	if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) return undefined;

	return date;
}

export async function createClientLog(
	by: string,
	group: string,
	type: LogType,
	demo: boolean,
	message?: string
): Promise<void> {
	const res = await fetch(
		resolve('/(protected)/[[demo=demo]]/logs', { demo: demo ? 'demo' : undefined }),
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ by, group, type, message })
		}
	);

	if (!res.ok) {
		throw new Error(`Failed to create log (${res.status})`);
	}
}
