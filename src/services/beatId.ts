export function createBeatId(): string {
	return globalThis.crypto.randomUUID();
}

export function hasBeatId(frontmatter: Record<string, unknown>): boolean {
	const value = Object.entries(frontmatter).find(([key]) => key.toLowerCase() === 'id')?.[1];
	return typeof value === 'string' ? value.trim().length > 0 : typeof value === 'number' && Number.isFinite(value);
}
