import {
	camelToTitleCase,
	dayBound,
	isNotEmptyStr,
	isString,
	isTimestamp,
	snakeToTitleCase,
	stringCheck,
	stringCheckTrim,
	stringToHex,
	trim,
	wordsToTitleCase
} from '#lib/utils.ts';
import { describe, it, expect } from 'vitest';

// stringToHex
describe('stringToHex', () => {
	it('converts a string to a hex color', () => {
		expect(stringToHex('Svelte')).toBe('#ff5a52');
	});
});

// wordsToTitleCase
describe('wordsToTitleCase', () => {
	it('formats supported naming conventions', () => {
		expect(wordsToTitleCase('hello world!')).toBe('Hello World!');
		expect(wordsToTitleCase('helloWorld!')).toBe('Hello World!');
		expect(wordsToTitleCase('hello_world!')).toBe('Helloworld!');
	});
});

// camelToTitleCase
describe('camelToTitleCase', () => {
	it('formats supported naming conventions', () => {
		expect(camelToTitleCase('hello world!')).toBe('Hello world!');
		expect(camelToTitleCase('helloWorld!')).toBe('Hello World!');
		expect(camelToTitleCase('hello_world!')).toBe('Hello_world!');
	});
});

// isString
describe('isString', () => {
	it('returns true for a string', () => {
		expect(isString('hello world!')).toBe(true);
	});

	it('returns false for non-string values', () => {
		expect(isString(123456)).toBe(false);
		expect(isString({ test: 'test' })).toBe(false);
	});
});

// trim
describe('trim', () => {
	it('trims whitespace from text', () => {
		expect(trim(' Hello World!    ')).toBe('Hello World!');
		expect(trim(' ')).toBe('');
	});

	it('returns an empty string unchanged', () => {
		expect(trim('')).toBe('');
	});
});

// isNotEmptyStr
describe('isNotEmptyStr', () => {
	it('returns true for non-empty values', () => {
		expect(isNotEmptyStr('Hello World!')).toBe(true);
		expect(isNotEmptyStr(' ')).toBe(true);
	});

	it('returns false for an empty string', () => {
		expect(isNotEmptyStr('')).toBe(false);
	});
});

// stringCheckTrim
describe('stringCheckTrim', () => {
	it('trims and returns a non-empty string', () => {
		expect(stringCheckTrim(' Hello World!    ')).toBe('Hello World!');
	});

	it('returns null for invalid values', () => {
		expect(stringCheckTrim({})).toBe(null);
		expect(stringCheckTrim(' ')).toBe(null);
		expect(stringCheckTrim('')).toBe(null);
	});
});

// stringCheck
describe('stringCheck', () => {
	it('returns a non-empty string unchanged', () => {
		expect(stringCheck(' Hello World!    ')).toBe(' Hello World!    ');
	});

	it('returns null for invalid values', () => {
		expect(stringCheck({})).toBe(null);
		expect(stringCheck(' ')).toBe(null);
		expect(stringCheck('')).toBe(null);
	});
});

// snakeToTitleCase
describe('snakeToTitleCase', () => {
	it('formats supported naming conventions', () => {
		expect(snakeToTitleCase('hello world!')).toBe('Hello world!');
		expect(snakeToTitleCase('helloWorld!')).toBe('HelloWorld!');
		expect(snakeToTitleCase('hello_world!')).toBe('Hello World!');
	});
});

// isTimestamp
describe('isTimestamp', () => {
	it('recognizes timestamp field names', () => {
		expect(isTimestamp('At')).toBe(true);
		expect(isTimestamp('Date')).toBe(true);
		expect(isTimestamp('Time')).toBe(true);
		expect(isTimestamp('AtDateTime')).toBe(true);
		expect(isTimestamp('AtSomeDateAtSomeWeirdTime')).toBe(true);
	});

	it('rejects fields without a timestamp suffix', () => {
		expect(isTimestamp('Hello World!')).toBe(false);
	});
});

// dayBound
describe('dayBound', () => {
	it('returns dayBound', () => {
		expect(dayBound('2024-01-15', false)).toEqual(new Date('2024-01-15T00:00:00'));
		expect(dayBound('2024-01-15', true)).toEqual(new Date('2024-01-15T23:59:59.999'));
	});

	it('returns undefined for missing or invalid values', () => {
		expect(dayBound(null, false)).toBeUndefined();
		expect(dayBound('', false)).toBeUndefined();
		expect(dayBound('2024-1-15', false)).toBeUndefined();
		expect(dayBound('2024/01/15', false)).toBeUndefined();
		expect(dayBound('not-a-date', false)).toBeUndefined();
		expect(dayBound('2024-02-30', false)).toBeUndefined();
	});
});
