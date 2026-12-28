import type { BookSetupEffect, BookSetupFieldState } from '../models/BookConfig';
import { parseFrontmatterBlock } from './bookSetupLogic';

export function hashText(value: string): string {
	let first = 0x811c9dc5;
	let second = 0x9e3779b9;
	for (let index = 0; index < value.length; index++) {
		const code = value.charCodeAt(index);
		first = Math.imul(first ^ code, 0x01000193);
		second = Math.imul(second ^ code, 0x85ebca6b);
	}
	return `${value.length}:${(first >>> 0).toString(16)}${(second >>> 0).toString(16)}`;
}

export function hashMarkdownContent(value: string): string {
	const parsed = parseFrontmatterBlock(value);
	return hashText(parsed ? `${stableValue(parsed.frontmatter)}\n${parsed.body}` : value);
}

export function removeEmptyFrontmatterBlock(content: string): string {
	const bom = content.startsWith('\uFEFF') ? '\uFEFF' : '';
	const text = bom ? content.slice(1) : content;
	const newline = text.includes('\r\n') ? '\r\n' : '\n';
	const lines = text.split(/\r?\n/);
	if ((lines[0] ?? '').trim() !== '---') return content;
	const end = lines.findIndex((line, index) =>
		index > 0 && (line.trim() === '---' || line.trim() === '...'),
	);
	if (end < 0 || lines.slice(1, end).some(line => line.trim() !== '')) return content;
	const bodyStart = lines[end + 1] === '' ? end + 2 : end + 1;
	return bom + lines.slice(bodyStart).join(newline);
}

export function fieldState(record: Record<string, unknown>, key: string): BookSetupFieldState {
	return Object.prototype.hasOwnProperty.call(record, key)
		? { exists: true, value: record[key] }
		: { exists: false };
}

export function equalFieldState(left: BookSetupFieldState, right: BookSetupFieldState): boolean {
	return left.exists === right.exists && (!left.exists || stableValue(left.value) === stableValue(right.value));
}

export function createFrontmatterEffect(
	path: string,
	beforeRecord: Record<string, unknown>,
	afterRecord: Record<string, unknown>,
	keys: Iterable<string>,
	frontmatterCreated = false,
): Extract<BookSetupEffect, { kind: 'frontmatter' }> | null {
	const before: Record<string, BookSetupFieldState> = {};
	const after: Record<string, BookSetupFieldState> = {};
	for (const key of keys) {
		const previous = fieldState(beforeRecord, key);
		const next = fieldState(afterRecord, key);
		if (equalFieldState(previous, next)) continue;
		before[key] = previous;
		after[key] = next;
	}
	return Object.keys(before).length > 0
		? { kind: 'frontmatter', path, before, after, ...(frontmatterCreated ? { frontmatterCreated: true } : {}) }
		: null;
}

function stableValue(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableValue).join(',')}]`;
	if (value && typeof value === 'object') {
		return `{${Object.keys(value as Record<string, unknown>).sort().map(key =>
			`${JSON.stringify(key)}:${stableValue((value as Record<string, unknown>)[key])}`,
		).join(',')}}`;
	}
	return JSON.stringify(value);
}
