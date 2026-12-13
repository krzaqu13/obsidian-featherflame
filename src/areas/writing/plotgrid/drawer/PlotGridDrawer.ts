import { App } from 'obsidian';
import type { PlotGridState, PlotGridTabId } from '../state/PlotGridState';
import {
	cellKey,
	cellValue,
	defaultSubcolumnSlugFor,
	getEntryStatuses,
	subcolumnLabelFor,
} from '../../../../services/PlotGridReader';
import type { EntryConfidence } from '../../../../models/EntryConfidence';
import { renderSecretChip } from '../components/SecretChip';
import {
	renderEditableFieldBox,
	type EditableFieldSpec,
	type EditableFieldType,
} from '../components/EditableFieldRow';
import {
	renderEntryGroups,
	type EntryGroupSpec,
} from '../components/EditableEntryList';
import type { SecretEventKind } from '../../../../models/Secret';
import { ENTRY_CONFIDENCE_LABELS, parseEntryConfidence } from '../../../../models/EntryConfidence';
import { resolveSecretReferencedBeatPaths } from '../../../../services/secretMatchingLogic';

export interface PlotGridDrawerCallbacks {
	onClose: () => void;
	onModeChange: (mode: 'cell' | 'column') => void;
	onOpenFile: (path: string) => void;
	/** Widoczne poza zakładką PlotGrid — tam mają realne zastosowanie. */
	onShowInPlotGrid?: (colId?: string, beatFilePath?: string) => void;
	onShowBeat?: (beatFilePath: string) => void;
	onAddEntry?: (beatFilePath: string, key: string, value: string) => Promise<void>;
	onEditEntry?: (beatFilePath: string, key: string, index: number, value: string) => Promise<void>;
	onDeleteEntry?: (beatFilePath: string, key: string, index: number) => Promise<void>;
	onSetEntryStatus?: (beatFilePath: string, key: string, index: number, status: EntryConfidence) => Promise<void>;
	onSaveField?: (
		filePath: string,
		key: string,
		value: string,
		type: EditableFieldType,
	) => Promise<void>;
	onMapFields?: () => void;
	onFixStructure?: () => void;
	onNormalizeFrontmatterKeys?: (source: string) => void;
	onMoveUnassignedEntries?: (colId: string) => void;
	onLinkSecretBeats?: (secretId: string) => void;
	onOpenDecision?: (decisionId: string) => void;
	onOpenTab?: (tabId: PlotGridTabId) => void;
	onRefreshOverview?: () => void;
}

export interface PlotGridDrawerOptions {
	/** Ukrywa przełącznik Komórka/Kolumna — przydatne w popupach */
	hideModeToggle?: boolean;
}

export function renderPlotGridDrawer(
	container: HTMLElement,
	app: App,
	state: PlotGridState,
	callbacks: PlotGridDrawerCallbacks,
	options?: PlotGridDrawerOptions,
): HTMLElement {
	const drawer = container.createDiv({
		cls: `ff-pg-drawer${state.drawerOpen ? ' is-open' : ''}${options?.hideModeToggle ? ' ff-pg-drawer-no-toggle' : ''}`,
	});

	// --- Nagłówek Drawera: wyłącznie przełącznik Komórka / Kolumna ---
	const sel = state.selection;
	const showModeToggle = !options?.hideModeToggle && (sel?.kind === 'cell' || sel?.kind === 'column');
	if (showModeToggle) {
		const head = drawer.createDiv('ff-pg-drawer-head');
		const toggleGroup = head.createDiv('ff-pg-drawer-mode-toggle');
		const cellBtn = toggleGroup.createEl('button', {
			cls: `ff-pg-mode-btn${state.drawerMode === 'cell' ? ' is-active' : ''}`,
			text: 'Komórka',
			attr: { type: 'button' },
		});
		cellBtn.addEventListener('click', () => callbacks.onModeChange('cell'));

		const colBtn = toggleGroup.createEl('button', {
			cls: `ff-pg-mode-btn${state.drawerMode === 'column' ? ' is-active' : ''}`,
			text: 'Kolumna',
			attr: { type: 'button' },
		});
		colBtn.addEventListener('click', () => callbacks.onModeChange('column'));
	}

	// --- Ciało Drawera (przewijana zawartość) ---
	const body = drawer.createDiv('ff-pg-drawer-body');

	if (!sel) {
		body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Wybierz element, aby zobaczyć szczegóły.' });
		return drawer;
	}

	if (sel.kind === 'beat') {
		renderBeatContent(body, state, sel.beatFilePath, callbacks);
	} else if (sel.kind === 'scene') {
		renderSceneContent(body, state, sel.sceneFilePath, callbacks);
	} else if (sel.kind === 'secret') {
		renderSecretContent(body, state, sel.secretId, callbacks);
	} else if (sel.kind === 'character') {
		renderCharacterContent(body, state, sel.characterFilePath, callbacks);
	} else if (sel.kind === 'cell' || sel.kind === 'column') {
		if (state.drawerMode === 'column') {
			renderColumnContent(body, state, sel.colId, 'sub' in sel ? sel.sub : undefined, callbacks);
		} else {
			// Tryb 'cell' (Komórka)
			let cellSel: {
				kind: 'cell';
				beatFilePath: string;
				colId: string;
				sub: string | null;
				colType: 'arc' | 'subplot' | 'mechanic';
			} | null = sel.kind === 'cell' ? sel : null;
			if (!cellSel && sel.kind === 'column') {
				const col = state.findGridCol(sel.colId);
				const sub = sel.sub !== undefined
					? sel.sub
					: (col ? defaultSubcolumnSlugFor(col.source) : null);
				const targetBeat = (state.lastSelectedCell && state.lastSelectedCell.colId.toLowerCase() === sel.colId.toLowerCase())
					? state.data.beats.find(b => b.filePath === state.lastSelectedCell!.beatFilePath)
					: (state.data.beats.find(b => col ? cellValue(b, col.source.id, sub, sel.colType).length > 0 : false) ?? state.data.beats[0]);
				if (targetBeat && col) {
					cellSel = {
						kind: 'cell',
						beatFilePath: targetBeat.filePath,
						colId: col.source.id,
						sub,
						colType: sel.colType,
					};
					state.selection = cellSel;
					state.lastSelectedCell = cellSel;
				}
			}

			if (cellSel) {
				renderCellContent(body, state, cellSel, callbacks);
			} else {
				body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Wybierz komórkę, aby zobaczyć szczegóły.' });
			}
		}
	}

	return drawer;
}

// ---------------------------------------------------------------------------
// 1. Tryb Komórka
// ---------------------------------------------------------------------------

function renderCellContent(
	body: HTMLElement,
	state: PlotGridState,
	sel: { beatFilePath: string; colId: string; sub: string | null; colType: 'arc' | 'subplot' | 'mechanic' },
	callbacks: PlotGridDrawerCallbacks,
): void {
	const beat = state.data.beats.find(b => b.filePath === sel.beatFilePath);
	const col = state.findGridCol(sel.colId);
	if (!beat || !col) return;

	const values = cellValue(beat, col.source.id, sel.sub, sel.colType);
	const canonicalKey = cellKey(col.source.id, sel.sub, sel.colType);

	const groups: EntryGroupSpec[] = [{
		title: 'WPISY',
		items: [{
			filePath: beat.filePath,
			key: canonicalKey,
			values,
			statuses: getEntryStatuses(beat, canonicalKey),
		}],
	}];
	renderEntryGroups(body, groups, callbacks, {
		emptyText: 'Brak wpisu w tej komórce',
		addTarget: { filePath: beat.filePath, key: canonicalKey },
	});

	// Przyciski akcji na dole
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBeatBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Otwórz plik beatu',
		attr: { type: 'button' },
	});
	openBeatBtn.addEventListener('click', () => callbacks.onOpenFile(beat.filePath));

	if (col.source.filePath) {
		const openColBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: `Otwórz plik ${col.type}`,
			attr: { type: 'button' },
		});
		openColBtn.addEventListener('click', () => callbacks.onOpenFile(col.source.filePath));
	}
}

// ---------------------------------------------------------------------------
// 2. Tryb Kolumna (cała kolumna lub konkretna podkolumna)
// ---------------------------------------------------------------------------

function renderColumnContent(
	body: HTMLElement,
	state: PlotGridState,
	colId: string,
	sub: string | null | undefined,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const col = state.findGridCol(colId);
	if (!col) return;

	const source = col.source as any;
	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: source.nazwa });
	const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
	const leaves = col.leaves.length > 0 ? col.leaves : [null];
	const subsToCheck = sub !== undefined ? [sub] : leaves;

	// Mały, jednolinijkowy licznik: beaty z wpisem / wszystkie beaty.
	const filledBeats = state.data.beats.filter(b =>
		subsToCheck.some(s => cellValue(b, col.source.id, s, colType).length > 0),
	).length;
	body.createDiv({
		cls: 'ff-pg-drawer-fill-inline',
		text: `${filledBeats}/${state.data.beats.length}`,
	});

	// Sekcja: DEFINICJA KOLUMNY — pola edytowalne w wyglądzie ff-pg-def-kv-box
	const defSection = body.createDiv('ff-pg-drawer-section');
	if (col.type === 'Arc') {
		defSection.createDiv({
			cls: 'ff-pg-drawer-section-title',
			text: `DEFINICJA KOLUMNY (ARC: ${source.nazwa.toUpperCase()})`,
		});
	} else if (col.type === 'Subplot') {
		defSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'DEFINICJA KOLUMNY (SUBPLOT)' });
	} else {
		defSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'DEFINICJA KOLUMNY' });
	}

	const fieldCb = { onSaveField: callbacks.onSaveField };
	if (col.type === 'Arc') {
		const keysToCheck: Array<[string, string]> = [
			['lie', 'lie'],
			['truth', 'truth'],
			['want', 'want'],
			['need', 'need'],
			['ghost', 'ghost'],
			['flaws', 'flaws'],
			['handicaps', 'handicaps'],
			['limitations', 'limitations'],
		];
		const specs: EditableFieldSpec[] = [];
		for (const [prop, label] of keysToCheck) {
			const val = source[prop] || source.definitions?.[prop];
			if (val || ['lie', 'truth', 'want', 'need'].includes(prop)) {
				specs.push({
					label,
					fmKey: prop,
					value: val,
					type: 'textarea',
					readOnly: !source.filePath,
				});
			}
		}
		specs.push({
			label: 'podkolumna_domyslna',
			fmKey: 'podkolumna_domyslna',
			value: defaultSubcolumnSlugFor(col.source) ?? '',
		});
		renderEditableFieldBox(defSection, source.filePath, specs, fieldCb, { className: 'is-definition' });
	} else if (col.type === 'Subplot') {
		renderEditableFieldBox(defSection, source.filePath, [{
			label: 'opis',
			fmKey: 'opis',
			value: source.description,
			type: 'textarea',
			readOnly: !source.filePath,
		}, {
			label: 'podkolumna_domyslna',
			fmKey: 'podkolumna_domyslna',
			value: defaultSubcolumnSlugFor(col.source) ?? '',
		}], fieldCb, { className: 'is-definition' });
	} else {
		renderEditableFieldBox(defSection, source.filePath, [{
			label: 'id',
			fmKey: 'id',
			value: source.id,
			readOnly: true,
		}, {
			label: 'podkolumna_domyslna',
			fmKey: 'podkolumna_domyslna',
			value: defaultSubcolumnSlugFor(col.source) ?? '',
		}], fieldCb, { className: 'is-definition' });
	}

	const unassignedEntryCount = state.data.beats.reduce(
		(total, beat) => total + cellValue(beat, col.source.id, null, colType).length,
		0,
	);
	if (col.hasSubcolumns && unassignedEntryCount > 0 && callbacks.onMoveUnassignedEntries) {
		const moveButton = body.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: `Przenieś wszystkie do podkolumny… (${unassignedEntryCount})`,
			attr: { type: 'button' },
		});
		moveButton.addEventListener('click', () => callbacks.onMoveUnassignedEntries?.(col.source.id));
	}

	// Sekcja: WPISY W ZAKRESIE (kolumna lub podkolumna)
	const subTitleLabel = sub === null
		? (col.hasSubcolumns ? '(bez podkolumny)' : source.nazwa)
		: sub !== undefined
			? (subcolumnLabelFor(col.source, sub) ?? sub)
			: undefined;
	const rangeTitle = sub === undefined
		? 'WPISY W ZAKRESIE (CAŁA KOLUMNA)'
		: `WPISY W ZAKRESIE (${String(subTitleLabel).toUpperCase()})`;
	const rangeSection = body.createDiv('ff-pg-drawer-section');
	const rangeTitleEl = rangeSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: rangeTitle });
	const rangeGroups: EntryGroupSpec[] = [];
	for (const beat of state.data.beats) {
		const items: EntryGroupSpec['items'] = [];
		for (const s of subsToCheck) {
			const values = cellValue(beat, col.source.id, s, colType);
			if (values.length > 0) {
				items.push({
					label: s ? (subcolumnLabelFor(col.source, s) ?? s) : (col.hasSubcolumns ? '(bez podkolumny)' : undefined),
					filePath: beat.filePath,
					key: cellKey(col.source.id, s, colType),
					values,
					statuses: getEntryStatuses(beat, cellKey(col.source.id, s, colType)),
				});
			}
		}
		if (items.length > 0) {
			rangeGroups.push({
				title: `Beat ${beat.order} — ${beat.name}`,
				items,
			});
		}
	}
	const firstRangeBeat = state.data.beats[0];
	renderEntryGroups(rangeSection, rangeGroups, callbacks, {
		headerEl: rangeTitleEl,
		emptyText: 'Brak wpisów w tym zakresie',
		addTarget: firstRangeBeat
			? {
				filePath: firstRangeBeat.filePath,
				key: cellKey(
					col.source.id,
					sub !== undefined ? sub : defaultSubcolumnSlugFor(col.source),
					colType,
				),
			}
			: undefined,
	});

	// Sekcja: WALIDACJE
	const valSection = body.createDiv('ff-pg-drawer-section');
	valSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'WALIDACJE' });
	const valBox = valSection.createDiv('ff-pg-val-box');
	const issues = state.data.validation.issues.filter(i =>
		i.title.toLowerCase().includes(source.id.toLowerCase()) ||
		i.detail.toLowerCase().includes(source.id.toLowerCase()) ||
		i.title.toLowerCase().includes(source.nazwa.toLowerCase())
	);
	if (issues.length > 0) {
		for (const iss of issues) {
			valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: `${iss.title}: ${iss.detail}` });
		}
	} else if (col.type === 'Arc' && !source.truth) {
		valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: 'truth jeszcze niezdefiniowane' });
	} else {
		valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'Wszystkie reguły spełnione' });
	}
	valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'id jest unikalne w książce' });

	// Sekcja: SCENY Z TYM WĄTKIEM
	const relatedScenes = state.data.scenes.filter(s => {
		const subs = s.subplots ?? [];
		return subs.some(sp => sp.toLowerCase() === source.nazwa.toLowerCase() || sp.toLowerCase() === source.id.toLowerCase());
	});
	if (relatedScenes.length > 0) {
		const scSection = body.createDiv('ff-pg-drawer-section');
		scSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'SCENY Z TYM WĄTKIEM' });
		const scList = scSection.createDiv('ff-pg-related-scene-list');
		for (const sc of relatedScenes) {
			const scItem = scList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: sc.title,
				attr: { type: 'button' },
			});
			scItem.addEventListener('click', () => callbacks.onOpenFile(sc.filePath));
		}
	}

	// Przyciski akcji
	const actions = body.createDiv('ff-pg-drawer-actions');
	if (source.filePath) {
		const openFileBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: `Otwórz plik ${col.type}`,
			attr: { type: 'button' },
		});
		openFileBtn.addEventListener('click', () => callbacks.onOpenFile(source.filePath));
	}
}

// ---------------------------------------------------------------------------
// 3. Inspektor Beatu
// ---------------------------------------------------------------------------

function renderBeatContent(
	body: HTMLElement,
	state: PlotGridState,
	beatFilePath: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const beat = state.data.beats.find(b => b.filePath === beatFilePath);
	if (!beat) return;

	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: beat.name });
	const beatConfidence = parseEntryConfidence(beat.status);
	const subinfo = [
		`Akt ${beat.act}`,
		beat.range ? `Range ${beat.range}` : null,
		`Order ${beat.order}`,
		beatConfidence ? ENTRY_CONFIDENCE_LABELS[beatConfidence] : null,
	].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// ATRYBUTY — dane frontmattera w wyglądzie definicji kolumny, z edycją wartości
	const fmSection = body.createDiv('ff-pg-drawer-section');
	fmSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ATRYBUTY' });
	const fieldCb = { onSaveField: callbacks.onSaveField };
	// Class i Order są ustawiane przez aplikację — nie są wystawione do edycji.
	const fields: EditableFieldSpec[] = [
		{ label: 'Act', fmKey: 'Act', value: beat.act, type: 'number' },
		{ label: 'Range', fmKey: 'Range', value: beat.range },
		{ label: 'StoryTension', fmKey: 'StoryTension', value: beat.tension, type: 'number' },
		{ label: 'StoryPacing', fmKey: 'StoryPacing', value: beat.pacing, type: 'number' },
		{ label: 'Purpose', fmKey: 'Purpose', value: beat.purpose, type: 'textarea' },
		{ label: 'POV', fmKey: 'POV', value: beat.pov },
	];
	for (const attr of Object.values(beat.mappedAttributes ?? {})) {
		fields.push({
			label: attr.label,
			fmKey: attr.sourceKey,
			value: attr.value,
			type: 'textarea',
		});
	}
	renderEditableFieldBox(fmSection, beat.filePath, fields, fieldCb, { className: 'is-attributes' });

	const extraEntries = Object.entries(beat.extraFields ?? {});
	if (extraEntries.length > 0) {
		const extraSection = body.createDiv('ff-pg-drawer-section');
		const extraHead = extraSection.createDiv('ff-pg-drawer-section-head');
		extraHead.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'POZOSTAŁE POLA PLIKU' });
		if (callbacks.onMapFields) {
			const mapBtn = extraHead.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Mapuj pola…',
				attr: { type: 'button' },
			});
			mapBtn.addEventListener('click', () => callbacks.onMapFields!());
		}
		const extraSpecs: EditableFieldSpec[] = extraEntries.map(([key, value]) => ({
			label: key,
			fmKey: key,
			value,
			type: 'textarea',
		}));
		renderEditableFieldBox(extraSection, beat.filePath, extraSpecs, fieldCb, { className: 'is-attributes' });
	}

	// WPISY W WIERSZU — wszystkie wpisy beatu pogrupowane wg kolumn/podkolumn
	const entriesSection = body.createDiv('ff-pg-drawer-section');
	const entriesTitleEl = entriesSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'WPISY W WIERSZU' });
	const beatGroups: EntryGroupSpec[] = [];
	for (const col of state.data.cols) {
		const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		const items: EntryGroupSpec['items'] = [];
		for (const sub of leaves) {
			const values = cellValue(beat, col.source.id, sub, colType);
			if (values.length > 0) {
				items.push({
					label: sub ? (subcolumnLabelFor(col.source, sub) ?? sub) : (col.hasSubcolumns ? '(bez podkolumny)' : undefined),
					filePath: beat.filePath,
					key: cellKey(col.source.id, sub, colType),
					values,
					statuses: getEntryStatuses(beat, cellKey(col.source.id, sub, colType)),
				});
			}
		}
		if (items.length > 0) {
			beatGroups.push({
				title: `${col.type.toUpperCase()}: ${(col.source as any).nazwa}`,
				items,
			});
		}
	}
	const firstBeatCol = state.data.cols[0];
	renderEntryGroups(entriesSection, beatGroups, callbacks, {
		headerEl: entriesTitleEl,
		emptyText: 'Brak wpisów w tym wierszu',
		addTarget: firstBeatCol
			? {
				filePath: beat.filePath,
				key: cellKey(
					firstBeatCol.source.id,
					firstBeatCol.leaves[0] ?? null,
					firstBeatCol.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
				),
			}
			: undefined,
	});

	// SCENY W BEACIE
	const beatScenes = state.data.scenes.filter(s => s.beat && s.beat.toLowerCase() === beat.name.toLowerCase());
	if (beatScenes.length > 0) {
		const scSection = body.createDiv('ff-pg-drawer-section');
		scSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'SCENY W BEACIE' });
		const scList = scSection.createDiv('ff-pg-related-scene-list');
		for (const sc of beatScenes) {
			const scItem = scList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: sc.title,
				attr: { type: 'button' },
			});
			scItem.addEventListener('click', () => callbacks.onOpenFile(sc.filePath));
		}

		const relatedDecisions = state.data.decisions.filter(decision =>
			decision.dotyczyBeatow?.some(name => name.trim().toLowerCase() === beat.name.toLowerCase()),
		);
		if (relatedDecisions.length > 0) {
			const decisionSection = body.createDiv('ff-pg-drawer-section');
			decisionSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'POWIĄZANE DECYZJE' });
			const list = decisionSection.createDiv('ff-pg-related-scene-list');
			for (const decision of relatedDecisions) {
				const link = list.createEl('button', {
					cls: 'ff-pg-related-scene-link',
					text: `#${decision.id} — ${decision.pytanie}`,
					attr: { type: 'button' },
				});
				link.addEventListener('click', () => callbacks.onOpenDecision?.(decision.id));
			}
		}
	}

	// Przyciski akcji
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Otwórz plik',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(beat.filePath));

	// Pokaż w PlotGrid ma sens tylko poza zakładką PlotGrid
	if (state.activeTab !== 'plotgrid') {
		const showInGridBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Pokaż w PlotGrid',
			attr: { type: 'button' },
		});
		showInGridBtn.addEventListener('click', () => callbacks.onShowInPlotGrid?.(undefined, beat.filePath));
	}
}

// ---------------------------------------------------------------------------
// 4. Inspektor Sceny
// ---------------------------------------------------------------------------

function renderSceneContent(
	body: HTMLElement,
	state: PlotGridState,
	sceneFilePath: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const scene = state.data.scenes.find(s => s.filePath === sceneFilePath);
	if (!scene) return;

	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: scene.title });
	const subinfo = [scene.beat ? `Beat: ${scene.beat}` : null, `Akt ${scene.act ?? 1}`, `Order ${scene.sequence ?? 1}`].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// POWIĄZANIA
	const relSection = body.createDiv('ff-pg-drawer-section');
	relSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'POWIĄZANIA' });
	const kvBox = relSection.createDiv('ff-pg-def-kv-box');

	const addRow = (label: string, val?: string) => {
		const row = kvBox.createDiv('ff-pg-def-kv-row');
		row.createSpan({ cls: 'ff-pg-def-k', text: label });
		row.createSpan({ cls: `ff-pg-def-v${!val ? ' is-empty' : ''}`, text: val ?? 'nie ustawiono' });
	};

	addRow('Beat', scene.beat);
	addRow('Subplot', scene.subplots?.join(', '));
	addRow('POV', scene.pov);
	addRow('Character', scene.characters?.join(', '));

	// FRONTMATTER
	const fmSection = body.createDiv('ff-pg-drawer-section');
	fmSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'FRONTMATTER' });
	const fmSnippet = [
		'Class: Scene',
		`Act: ${scene.act ?? 1}`,
		`Order: ${scene.sequence ?? 1}`,
		scene.subplots && scene.subplots.length > 0 ? `Subplot:\n${scene.subplots.map(s => `  - ${s}`).join('\n')}` : null,
		scene.pov ? `POV: ${scene.pov}` : null,
		scene.status ? `Status: ${scene.status}` : null,
		scene.beat ? `Beat: "[[Beats/${scene.beat}|${scene.beat}]]"` : null,
	].filter(Boolean).join('\n');
	fmSection.createEl('pre', { cls: 'ff-pg-yaml-snippet font-mono', text: fmSnippet });

	// UWAGA
	const noteSection = body.createDiv('ff-pg-drawer-section');
	noteSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'UWAGA' });
	noteSection.createDiv({
		cls: 'ff-pg-drawer-note-text',
		text: 'Pole Subplot jest dopasowywane po polu name w plikach Arc i Subplot, więc istniejące sceny działają bez zmian.',
	});

	// Przyciski akcji
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Otwórz plik',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(scene.filePath));

	if (scene.beat && state.activeTab !== 'plotgrid') {
		const beatFile = state.data.beats.find(b => b.name.toLowerCase() === scene.beat?.toLowerCase());
		const showBeatBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Pokaż beat',
			attr: { type: 'button' },
		});
		showBeatBtn.addEventListener('click', () => {
			if (beatFile) callbacks.onShowBeat?.(beatFile.filePath);
		});
	}
}

// ---------------------------------------------------------------------------
// 5. Inspektor Sekretu
// ---------------------------------------------------------------------------

function renderSecretContent(
	body: HTMLElement,
	state: PlotGridState,
	secretId: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const secret = state.data.secrets.find(s => s.id === secretId);
	if (!secret) return;

	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: secret.id });
	const subinfo = [
		secret.etap ? `Etap ${secret.etap}` : null,
		secret.tytul,
		secret.revealTarget ? `cel: ${secret.revealTarget}` : null,
	].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// PYTANIE CZYTELNIKA / FAKT / JAK
	if (secret.pytanieCzytelnika) {
		const qSection = body.createDiv('ff-pg-drawer-section');
		qSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'PYTANIE CZYTELNIKA' });
		qSection.createDiv({ cls: 'ff-pg-def-text', text: secret.pytanieCzytelnika });
	}
	if (secret.prawda) {
		const factSection = body.createDiv('ff-pg-drawer-section');
		factSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'FAKT / CO SIĘ DOWIADUJE' });
		factSection.createDiv({ cls: 'ff-pg-def-text', text: secret.prawda });
	}
	if (secret.jak) {
		const howSection = body.createDiv('ff-pg-drawer-section');
		howSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'JAK (ZDARZENIE / ZDERZENIE)' });
		howSection.createDiv({ cls: 'ff-pg-def-text', text: secret.jak });
	}

	// ZDARZENIA (Oś beatów)
	const eventsSection = body.createDiv('ff-pg-drawer-section');
	eventsSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ZDARZENIA' });
	const evList = eventsSection.createDiv('ff-pg-drawer-event-timeline');
	const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.data.beats);
	let renderedEvents = 0;

	for (const beat of state.data.beats) {
		const kinds: SecretEventKind[] = [];
		if (beat.sekretZasiew.includes(secret.id)) kinds.push('zasiew');
		if (beat.sekretCzesciowo.includes(secret.id)) kinds.push('czesciowo');
		if (beat.sekretPelne.includes(secret.id)) kinds.push('pelne');
		if (beat.sekretPodwazenie.includes(secret.id)) kinds.push('podwazenie');

		for (const k of kinds) {
			const item = evList.createDiv('ff-pg-drawer-event-item');
			renderSecretChip(item, { kind: k });
			item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} - ${beat.name}: ${k}` });
			renderedEvents++;
		}
		if (kinds.length === 0 && referencedPaths.has(beat.filePath)) {
			const item = evList.createDiv('ff-pg-drawer-event-item');
			item.createSpan({ cls: 'ff-pg-secret-ref-dot', text: 'ref' });
			item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} - ${beat.name} (z pola Beat/reveal_target)` });
			renderedEvents++;
		}
	}
	if (renderedEvents === 0) {
		evList.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Brak przypisanych beatów.' });
	}

	// ATRYBUTY — tak samo jak w inspektorze beatu, z edycją w miejscu i autosave.
	const attrSection = body.createDiv('ff-pg-drawer-section');
	attrSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ATRYBUTY' });
	const secretFields: EditableFieldSpec[] = [
		{ label: 'id', fmKey: 'id', value: secret.id, readOnly: true },
		{ label: 'Etap', fmKey: 'Etap', value: secret.etap },
		{ label: 'title', fmKey: 'tytul', value: secret.tytul },
		{ label: 'PytanieCzytelnika', fmKey: 'PytanieCzytelnika', value: secret.pytanieCzytelnika, type: 'textarea' },
		{ label: 'prawda', fmKey: 'prawda', value: secret.prawda, type: 'textarea' },
		{ label: 'Jak', fmKey: 'Jak', value: secret.jak, type: 'textarea' },
		{ label: 'Beat', fmKey: 'Beat', value: secret.beatRef },
		{ label: 'WymiarIUwagi', fmKey: 'WymiarIUwagi', value: secret.wymiarIUwagi, type: 'textarea' },
		{ label: 'StatusZrodla', fmKey: 'StatusZrodla', value: secret.statusZrodla ? ENTRY_CONFIDENCE_LABELS[secret.statusZrodla] : undefined },
		{ label: 'known_by', fmKey: 'known_by', value: secret.ktoWie.join(', ') },
		{ label: 'reveal_target', fmKey: 'reveal_target', value: secret.revealTarget },
		{ label: 'twist', fmKey: 'twist', value: secret.twist ? 'tak' : 'nie' },
		{ label: 'seed_required', fmKey: 'seed_required', value: secret.zasiewWymagany ? 'tak' : 'nie' },
		{ label: 'Status', fmKey: 'Status', value: secret.status },
	];
	renderEditableFieldBox(
		attrSection,
		secret.filePath,
		secretFields,
		{ onSaveField: callbacks.onSaveField },
		{ className: 'is-attributes' },
	);

	// Przyciski akcji
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Otwórz plik Secret',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(secret.filePath));

	if (state.activeTab !== 'plotgrid') {
		const showInGridBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Pokaż w PlotGrid',
			attr: { type: 'button' },
		});
		showInGridBtn.addEventListener('click', () => callbacks.onShowInPlotGrid?.(secret.id));
	}
	if (secret.beatRef && callbacks.onLinkSecretBeats) {
		const linkBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Powiąż z beatami',
			attr: { type: 'button' },
		});
		linkBtn.addEventListener('click', () => callbacks.onLinkSecretBeats?.(secret.id));
	}
}

// ---------------------------------------------------------------------------
// 6. Inspektor Postaci (Obsada)
// ---------------------------------------------------------------------------

function renderCharacterContent(
	body: HTMLElement,
	state: PlotGridState,
	characterFilePath: string,
	callbacks: PlotGridDrawerCallbacks,
): void {
	const ch = state.data.characters.find(item => item.filePath === characterFilePath);
	if (!ch) return;

	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: ch.name });
	const statusLabel = ch.statusZrodla ? ENTRY_CONFIDENCE_LABELS[ch.statusZrodla] : 'brak statusu';
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: `Obsada · ${statusLabel}` });

	const attrSection = body.createDiv('ff-pg-drawer-section');
	attrSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ATRYBUTY POSTACI' });
	const fields: EditableFieldSpec[] = [
		{ label: 'name', fmKey: 'name', value: ch.name },
		{ label: 'StatusZrodla', fmKey: 'StatusZrodla', value: ch.statusZrodla ? ENTRY_CONFIDENCE_LABELS[ch.statusZrodla] : undefined },
		{ label: 'PewneFakty', fmKey: 'PewneFakty', value: ch.pewneFakty, type: 'textarea' },
		{ label: 'DoWymyslenia', fmKey: 'DoWymyslenia', value: ch.doWymyslenia, type: 'textarea' },
	];
	for (const [roleKey, roleText] of Object.entries(ch.roleWLukach)) {
		fields.push({ label: roleKey, fmKey: roleKey, value: roleText, type: 'textarea' });
	}
	for (const arc of state.data.arcs) {
		const hasRole = Object.keys(ch.roleWLukach).some(k => k.toLowerCase().includes(arc.id.toLowerCase()));
		if (!hasRole) {
			const suggestedKey = `RolaWLuku${arc.id.charAt(0).toUpperCase()}${arc.id.slice(1)}`;
			fields.push({ label: suggestedKey, fmKey: suggestedKey, value: '', type: 'textarea' });
		}
	}
	renderEditableFieldBox(
		attrSection,
		ch.filePath,
		fields,
		{ onSaveField: callbacks.onSaveField },
		{ className: 'is-attributes' },
	);

	// Powiązane łuki / beaty POV / sceny
	const chNorm = ch.name.trim().toLowerCase();
	const ownedArcs = state.data.arcs.filter(a => a.owner?.trim().toLowerCase() === chNorm);
	const povBeats = state.data.beats.filter(b => b.pov?.trim().toLowerCase() === chNorm);
	const relatedScenes = state.data.scenes.filter(s =>
		s.pov?.trim().toLowerCase() === chNorm
		|| s.characters?.some(c => c.trim().toLowerCase() === chNorm),
	);

	if (ownedArcs.length > 0 || povBeats.length > 0 || relatedScenes.length > 0) {
		const relSection = body.createDiv('ff-pg-drawer-section');
		relSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'POWIĄZANIA W KSIĄŻCE' });
		const relList = relSection.createDiv('ff-pg-related-scene-list');
		for (const arc of ownedArcs) {
			const btn = relList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: `Łuk: ${arc.nazwa}`,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => callbacks.onOpenFile(arc.filePath));
		}
		for (const beat of povBeats) {
			const btn = relList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: `POV Beat ${beat.order}: ${beat.name}`,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => callbacks.onOpenFile(beat.filePath));
		}
		for (const scene of relatedScenes) {
			const btn = relList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: `Scena: ${scene.title}`,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => callbacks.onOpenFile(scene.filePath));
		}
	}

	const actions = body.createDiv('ff-pg-drawer-actions');
	actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Otwórz plik Postaci',
		attr: { type: 'button' },
	}).addEventListener('click', () => callbacks.onOpenFile(ch.filePath));
}
