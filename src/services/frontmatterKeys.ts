export interface FrontmatterKeyChange {
	from: string;
	to: string;
}

export interface FrontmatterKeyFilePlan {
	filePath: string;
	changes: FrontmatterKeyChange[];
}

const KEY_ALIASES_BY_CLASS: Record<string, Record<string, string[]>> = {
	beat: {
		title: ['Title', 'Nazwa', 'nazwa', 'name', 'Name'],
		column_order: ['columnOrder', 'ColumnOrder', 'column order', 'Column Order'],
	},
	arc: {
		nazwa: ['Nazwa', 'name', 'Name', 'title', 'Title'],
		kolor: ['Kolor', 'color', 'Color', 'colour', 'Colour'],
		stan: ['Stan', 'Status', 'status', 'state', 'State'],
		column_order: ['columnOrder', 'ColumnOrder', 'column order', 'Column Order', 'kolumna'],
		podkolumny: ['Podkolumny', 'subcolumns', 'Subcolumns'],
	},
	subplot: {
		nazwa: ['Nazwa', 'name', 'Name', 'title', 'Title'],
		kolor: ['Kolor', 'color', 'Color', 'colour', 'Colour'],
		stan: ['Stan', 'Status', 'status', 'state', 'State'],
		column_order: ['columnOrder', 'ColumnOrder', 'column order', 'Column Order', 'kolumna'],
		podkolumny: ['Podkolumny', 'subcolumns', 'Subcolumns'],
	},
	mechanic: {
		nazwa: ['Nazwa', 'name', 'Name', 'title', 'Title'],
		kolor: ['Kolor', 'color', 'Color', 'colour', 'Colour'],
		column_order: ['columnOrder', 'ColumnOrder', 'column order', 'Column Order', 'kolumna'],
		podkolumny: ['Podkolumny', 'subcolumns', 'Subcolumns'],
	},
	secret: {
		tytul: ['Tytul', 'title', 'Title'],
		prawda: ['Prawda', 'truth', 'Truth'],
		kto_wie: ['KtoWie', 'known_by', 'knownBy'],
		reveal_target: ['revealTarget', 'TargetBeat', 'target_beat'],
	},
	decision: {
		id: ['Id'],
		pytanie: ['Pytanie', 'question'],
		opcje: ['Opcje', 'options'],
		status: ['Status', 'stan'],
		zalezy_od: ['ZalezyOd', 'Zalezy_Od'],
		odblokowuje: ['Odblokowuje'],
		rozstrzygniecie: ['Rozstrzygniecie', 'decyzja'],
		data: ['Data', 'date'],
		zastepuje: ['Zastępuje', 'zastępuje'],
	},
	character: {
		name: ['Name', 'nazwa', 'Nazwa', 'title', 'Title'],
	},
	scene: {
		title: ['Title', 'Nazwa', 'nazwa', 'name', 'Name'],
	},
};

/** Preferuje dokładnie podany (kanoniczny) klucz, potem dopasowanie bez względu na wielkość liter. */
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

export function canonicalFrontmatterKey(className: string | undefined, key: string): string {
	const fields = className ? KEY_ALIASES_BY_CLASS[className.trim().toLowerCase()] : undefined;
	if (!fields) return key;
	for (const [canonical, aliases] of Object.entries(fields)) {
		if ([canonical, ...aliases].some(alias => alias.toLowerCase() === key.toLowerCase())) {
			return canonical;
		}
	}
	return key;
}

/** Zwraca rozpoznane, niekanoniczne klucze frontmattera dla danej klasy pliku. */
export function findFrontmatterKeyChanges(
	frontmatter: Record<string, unknown>,
	className: string,
): FrontmatterKeyChange[] {
	const fields = KEY_ALIASES_BY_CLASS[className.trim().toLowerCase()];
	if (!fields) return [];

	const changes: FrontmatterKeyChange[] = [];
	const actualKeys = Object.keys(frontmatter);
	for (const [canonical, aliases] of Object.entries(fields)) {
		const recognized = [canonical, ...aliases];
		const seen = new Set<string>();
		for (const alias of recognized) {
			const actual = actualKeys.find(key => key.toLowerCase() === alias.toLowerCase());
			if (actual && actual !== canonical && !seen.has(actual)) {
				seen.add(actual);
				changes.push({ from: actual, to: canonical });
			}
		}
	}
	return changes;
}

/** Stosuje zmiany zachowując wartość klucza kanonicznego, jeśli występuje. */
export function normalizeFrontmatterKeys(
	frontmatter: Record<string, unknown>,
	changes: FrontmatterKeyChange[],
): void {
	const byTarget = new Map<string, string[]>();
	for (const change of changes) {
		const aliases = byTarget.get(change.to) ?? [];
		aliases.push(change.from);
		byTarget.set(change.to, aliases);
	}

	for (const [canonical, aliases] of byTarget) {
		if (!Object.prototype.hasOwnProperty.call(frontmatter, canonical)) {
			const source = aliases.find(alias => Object.prototype.hasOwnProperty.call(frontmatter, alias));
			if (source !== undefined) frontmatter[canonical] = frontmatter[source];
		}
		for (const alias of aliases) delete frontmatter[alias];
	}
}
