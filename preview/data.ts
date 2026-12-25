// Przykładowe, zmyślone dane zamiast vaulta.
import type { Arc } from '../src/models/Arc';
import type { Beat } from '../src/models/Beat';
import type { Character } from '../src/models/Character';
import { ALL_STRUCTURE_PRESETS } from '../src/models/StructurePresets';

export const profile = ALL_STRUCTURE_PRESETS[0]!;
const anchorKeys = profile.arcElements.filter(e => e.kind === 'anchor').map(e => e.key);

const arc = (id: string, name: string, owner: string, color: string, order: number): Arc => ({
	filePath: `Arcs/${name}.md`, id, name, owner, color, columnOrder: order,
	subcolumnNames: [], status: 'approved', definitions: {},
	ghost: 'Zawiódł kogoś, kto mu ufał.', lie: 'Muszę radzić sobie sam.',
	truth: 'Proszenie o pomoc to siła.', want: 'Udowodnić swoją wartość.', need: 'Zaufać innym.',
});

export const arcs = [arc('alan', 'Łuk Alana', 'Alan', '#e8a93c', 0), arc('mira', 'Łuk Miry', 'Mira', '#8b7cf6', 1)];

export const characters: Character[] = ['Alan', 'Mira', 'Oren'].map(name => ({
	filePath: `Characters/${name}.md`, id: name.toLowerCase(), name, arcRoles: {},
}));

const names = ['Hak', 'Punkt zapalny', 'Próg', 'Próby', 'Punkt środkowy', 'Nacisk', 'Kryzys', 'Kulminacja', 'Rozwiązanie'];
const alan = [-4, -3, -3, -2, 0, -2, -4, 3, 4];
const mira = [2, 2, 1, 0, -1, -2, -2, -3, -3];

export const beats: Beat[] = names.map((name, i) => ({
	filePath: `Beats/${name}.md`, name, act: i < 3 ? 1 : i < 6 ? 2 : 3, order: i, status: 'open',
	tension: Math.min(10, i + 2), pacing: [3, 4, 5, 5, 7, 6, 8, 10, 3][i],
	arcPositions: { alan: alan[i]!, mira: mira[i]! },
	arcAnchors: anchorKeys[i] ? { alan: [anchorKeys[i]!] } : {},
	secretSeed: [], secretPartial: [], secretReveal: [], secretUndermine: [],
	cells: { arc_alan: [`Przykładowy wpis: ${name}`] }, entryStatuses: {},
}));
