import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import type { Character } from '../../../models/Character';
import type { StructureProfile } from '../../../models/StructureProfile';
import { pluralPl } from '../../../i18n';
import {
	computeArcBeatCoverage,
	computeSparklinePercent,
	countArcWarnings,
	getBeatArcPosition,
	validateArcAxis,
} from '../../../services/arcAxisLogic';
import { findCharacterOwnedArcs } from '../../../services/worldCharactersLogic';

export interface StudioArcSidebarOptions {
	arcs: Arc[];
	characters: Character[];
	beats: Beat[];
	profile?: StructureProfile;
	selectedArcId?: string;
	selectedCharacterPath?: string;
	inLeftSidebar?: boolean;
	onSelectArc: (arcId: string) => void;
	onSelectCharacter?: (characterFilePath: string) => void;
	onCreateArcForCharacter: (characterName: string) => void;
	onArcContextMenu?: (event: MouseEvent, arc: Arc) => void;
	onCharacterContextMenu?: (event: MouseEvent, character: Character) => void;
}

export function renderStudioArcSidebar(container: HTMLElement, opts: StudioArcSidebarOptions): HTMLElement {
	const nav = container.createEl('nav', {
		cls: `ff-arc-sidebar${opts.inLeftSidebar ? ' is-in-left-sidebar' : ''}`,
		attr: { 'aria-label': 'Lista łuków i postaci' },
	});

	// 1. Arc cards at the very top
	nav.createDiv({
		cls: 'ff-arc-eyebrow',
		text: `Łuki (${opts.arcs.length})`,
	});

	if (opts.arcs.length === 0) {
		nav.createDiv({
			cls: 'ff-arc-sidebar-empty',
			text: 'Brak łuków — utwórz pierwszy łuk dla postaci poniżej lub przyciskiem Nowy łuk.',
		});
	} else {
		for (const arc of opts.arcs) {
			const isSelected = arc.id === opts.selectedArcId;
			const card = nav.createEl('button', {
				cls: `ff-arc-card${isSelected ? ' is-selected' : ''}`,
				attr: {
					type: 'button',
					'aria-pressed': String(isSelected),
					...(arc.filePath ? { 'data-path': arc.filePath } : {}),
				},
			});

			const top = card.createDiv('ff-arc-card-top');
			const swatch = top.createSpan('ff-arc-swatch');
			swatch.style.background = arc.color;
			top.createSpan({ cls: 'ff-arc-card-name', text: arc.name });

			const subCount = arc.subcolumnNames.length;
			const ownerText = arc.owner ? `owner: ${arc.owner}` : 'bez właściciela';
			const subText = subCount > 0 ? `podkolumny: ${subCount}` : 'bez podkolumn';
			card.createDiv({ cls: 'ff-arc-card-meta', text: `${ownerText} · ${subText}` });

			if (opts.beats.length > 0) {
				const spark = card.createDiv(`ff-arc-sparkline${opts.beats.length > 24 ? ' is-dense' : ''}`);
				for (const beat of opts.beats) {
					const pos = getBeatArcPosition(beat, arc.id);
					if (pos === undefined) {
						spark.createSpan('ff-arc-spark-gap');
					} else {
						const bar = spark.createSpan('ff-arc-spark-bar');
						bar.style.background = arc.color;
						bar.style.height = `${computeSparklinePercent(pos)}%`;
					}
				}
			}

			const coverage = computeArcBeatCoverage(arc.id, opts.beats);
			const warnings = countArcWarnings(validateArcAxis(arc, opts.beats, opts.profile));

			const footer = card.createDiv('ff-arc-card-footer');
			const track = footer.createSpan('ff-arc-progress-track');
			const fill = track.createSpan('ff-arc-progress-fill');
			fill.style.background = arc.color;
			fill.style.width = `${coverage.percent}%`;

			footer.createSpan({
				cls: 'ff-arc-card-count',
				text: `${coverage.filled} z ${coverage.total}`,
			});

			if (warnings > 0) {
				footer.createSpan({
					cls: 'ff-arc-pill-badge is-warning',
					text: pluralPl(warnings, 'uwaga', 'uwagi', 'uwag'),
				});
			}

			card.addEventListener('click', () => opts.onSelectArc(arc.id));
			if (opts.onArcContextMenu) {
				card.addEventListener('contextmenu', (ev: MouseEvent) => {
					ev.preventDefault();
					ev.stopPropagation();
					opts.onArcContextMenu!(ev, arc);
				});
			}
		}
	}

	// 2. Rest of characters below (without arcs) — clickable to open without arc content
	const unassigned = opts.characters.filter(ch => findCharacterOwnedArcs(ch, opts.arcs).length === 0);
	nav.createDiv({
		cls: 'ff-arc-eyebrow ff-arc-sidebar-unassigned-heading',
		text: `Postacie bez łuku (${unassigned.length})`,
	});

	if (unassigned.length === 0) {
		nav.createDiv({
			cls: 'ff-arc-sidebar-empty',
			text: opts.characters.length === 0
				? 'Brak postaci w projekcie.'
				: 'Wszystkie postacie mają swój łuk.',
		});
	} else {
		for (const character of unassigned) {
			const isSelected = character.filePath === opts.selectedCharacterPath;
			const row = nav.createDiv({
				cls: `ff-arc-unassigned-row${opts.onSelectCharacter ? ' is-clickable' : ''}${isSelected ? ' is-selected' : ''}`,
				attr: {
					'data-path': character.filePath,
					...(opts.onSelectCharacter ? { role: 'button', tabindex: '0', 'aria-pressed': String(isSelected) } : {}),
				},
			});
			row.createSpan({
				cls: 'ff-arc-unassigned-name',
				text: character.name,
				attr: { title: character.name },
			});
			const btn = row.createEl('button', {
				cls: 'ff-arc-btn-mini',
				text: 'Utwórz łuk',
				attr: { type: 'button' },
			});
			btn.addEventListener('click', (ev: MouseEvent) => {
				ev.stopPropagation();
				opts.onCreateArcForCharacter(character.name);
			});

			if (opts.onSelectCharacter) {
				row.addEventListener('click', () => opts.onSelectCharacter!(character.filePath));
				row.addEventListener('keydown', (ev: KeyboardEvent) => {
					if (ev.key === 'Enter' || ev.key === ' ') {
						ev.preventDefault();
						opts.onSelectCharacter!(character.filePath);
					}
				});
			}

			if (opts.onCharacterContextMenu) {
				row.addEventListener('contextmenu', (ev: MouseEvent) => {
					ev.preventDefault();
					ev.stopPropagation();
					opts.onCharacterContextMenu!(ev, character);
				});
			}
		}
	}

	return nav;
}
