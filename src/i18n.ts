const IRREGULAR_PLURALS: Record<string, string> = {
	beat: 'beats',
	cell: 'cells',
	character: 'characters',
	column: 'columns',
	entry: 'entries',
	file: 'files',
	'full reveal': 'full reveals',
	issue: 'issues',
	level: 'levels',
	mapping: 'mappings',
	'missing section': 'missing sections',
	occurrence: 'occurrences',
	rule: 'rules',
	scene: 'scenes',
	secret: 'secrets',
	section: 'sections',
	'empty section': 'empty sections',
	subplot: 'subplots',
	subcolumn: 'subcolumns',
	'unmapped field': 'unmapped fields',
	warning: 'warnings',
	word: 'words',
};

/** English count label: `plural(3, "beat")` → `"3 beats"`. */
export function plural(n: number, word: string): string {
	if (n === 1) return `1 ${word}`;
	return `${n} ${IRREGULAR_PLURALS[word] ?? `${word}s`}`;
}
