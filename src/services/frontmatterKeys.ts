/** Prefers an exact canonical key match, then falls back to case-insensitive matching. */
export function frontmatterValue(
	frontmatter: Record<string, unknown>,
	keys: string[],
): unknown {
	for (const key of keys) {
		if (Object.prototype.hasOwnProperty.call(frontmatter, key)) return frontmatter[key];
		const matched = Object.keys(frontmatter).find(actual => actual.toLowerCase() === key.toLowerCase());
		if (matched !== undefined) return frontmatter[matched];
	}
	return undefined;
}

export function hasFrontmatterKey(
	frontmatter: Record<string, unknown>,
	key: string,
): boolean {
	return Object.keys(frontmatter).some(actual => actual.toLowerCase() === key.toLowerCase());
}
