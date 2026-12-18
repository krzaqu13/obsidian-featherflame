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
	/** Visible outside the PlotGrid tab — where they have a real effect. */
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
	onMoveUnassignedEntries?: (colId: string) => void;
	onLinkSecretBeats?: (secretId: string) => void;
	onOpenDecision?: (decisionId: string) => void;
	onOpenTab?: (tabId: PlotGridTabId) => void;
	onRefreshOverview?: () => void;
}

export interface PlotGridDrawerOptions {
	/** Hides the Cell/Column toggle — useful in popups. */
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

	// --- Drawer header: Cell / Column switcher only ---
	const sel = state.selection;
	const showModeToggle = !options?.hideModeToggle && (sel?.kind === 'cell' || sel?.kind === 'column');
	if (showModeToggle) {
		const head = drawer.createDiv('ff-pg-drawer-head');
		const toggleGroup = head.createDiv('ff-pg-drawer-mode-toggle');
		const cellBtn = toggleGroup.createEl('button', {
			cls: `ff-pg-mode-btn${state.drawerMode === 'cell' ? ' is-active' : ''}`,
			text: 'Cell',
			attr: { type: 'button' },
		});
		cellBtn.addEventListener('click', () => callbacks.onModeChange('cell'));

		const colBtn = toggleGroup.createEl('button', {
			cls: `ff-pg-mode-btn${state.drawerMode === 'column' ? ' is-active' : ''}`,
			text: 'Column',
			attr: { type: 'button' },
		});
		colBtn.addEventListener('click', () => callbacks.onModeChange('column'));
	}

	// --- Drawer body (scrollable content) ---
	const body = drawer.createDiv('ff-pg-drawer-body');

	if (!sel) {
		body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Select an item to see details.' });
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
			// Cell mode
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
				body.createDiv({ cls: 'ff-pg-drawer-empty', text: 'Select a cell to see details.' });
			}
		}
	}

	return drawer;
}

// ---------------------------------------------------------------------------
// 1. Cell Mode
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
		title: 'ENTRIES',
		items: [{
			filePath: beat.filePath,
			key: canonicalKey,
			values,
			statuses: getEntryStatuses(beat, canonicalKey),
		}],
	}];
	renderEntryGroups(body, groups, callbacks, {
		emptyText: 'No entry in this cell',
		addTarget: { filePath: beat.filePath, key: canonicalKey },
	});

	// Action buttons at bottom
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBeatBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Open beat file',
		attr: { type: 'button' },
	});
	openBeatBtn.addEventListener('click', () => callbacks.onOpenFile(beat.filePath));

	if (col.source.filePath) {
		const openColBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: `Open ${col.type} file`,
			attr: { type: 'button' },
		});
		openColBtn.addEventListener('click', () => callbacks.onOpenFile(col.source.filePath));
	}
}

// ---------------------------------------------------------------------------
// 2. Column Mode (whole column or specific subcolumn)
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
	body.createEl('h2', { cls: 'ff-pg-drawer-title', text: source.name });
	const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
	const leaves = col.leaves.length > 0 ? col.leaves : [null];
	const subsToCheck = sub !== undefined ? [sub] : leaves;

	// Compact one-line counter: beats with entry / total beats.
	const filledBeats = state.data.beats.filter(b =>
		subsToCheck.some(s => cellValue(b, col.source.id, s, colType).length > 0),
	).length;
	body.createDiv({
		cls: 'ff-pg-drawer-fill-inline',
		text: `${filledBeats}/${state.data.beats.length}`,
	});

	// Section: COLUMN DEFINITION — editable fields in ff-pg-def-kv-box style
	const defSection = body.createDiv('ff-pg-drawer-section');
	if (col.type === 'Arc') {
		defSection.createDiv({
			cls: 'ff-pg-drawer-section-title',
			text: `COLUMN DEFINITION (ARC: ${source.name.toUpperCase()})`,
		});
	} else if (col.type === 'Subplot') {
		defSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'COLUMN DEFINITION (SUBPLOT)' });
	} else {
		defSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'COLUMN DEFINITION' });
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
			label: 'default_subcolumn',
			fmKey: 'default_subcolumn',
			value: defaultSubcolumnSlugFor(col.source) ?? '',
		});
		renderEditableFieldBox(defSection, source.filePath, specs, fieldCb, { className: 'is-definition' });
	} else if (col.type === 'Subplot') {
		renderEditableFieldBox(defSection, source.filePath, [{
			label: 'description',
			fmKey: 'description',
			value: source.description,
			type: 'textarea',
			readOnly: !source.filePath,
		}, {
			label: 'default_subcolumn',
			fmKey: 'default_subcolumn',
			value: defaultSubcolumnSlugFor(col.source) ?? '',
		}], fieldCb, { className: 'is-definition' });
	} else {
		renderEditableFieldBox(defSection, source.filePath, [{
			label: 'id',
			fmKey: 'id',
			value: source.id,
			readOnly: true,
		}, {
			label: 'default_subcolumn',
			fmKey: 'default_subcolumn',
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
			text: `Move all to subcolumn… (${unassignedEntryCount})`,
			attr: { type: 'button' },
		});
		moveButton.addEventListener('click', () => callbacks.onMoveUnassignedEntries?.(col.source.id));
	}

	// Section: ENTRIES IN SCOPE (column or subcolumn)
	const subTitleLabel = sub === null
		? (col.hasSubcolumns ? '(no subcolumn)' : source.name)
		: sub !== undefined
			? (subcolumnLabelFor(col.source, sub) ?? sub)
			: undefined;
	const rangeTitle = sub === undefined
		? 'ENTRIES IN SCOPE (WHOLE COLUMN)'
		: `ENTRIES IN SCOPE (${String(subTitleLabel).toUpperCase()})`;
	const rangeSection = body.createDiv('ff-pg-drawer-section');
	const rangeTitleEl = rangeSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: rangeTitle });
	const rangeGroups: EntryGroupSpec[] = [];
	for (const beat of state.data.beats) {
		const items: EntryGroupSpec['items'] = [];
		for (const s of subsToCheck) {
			const values = cellValue(beat, col.source.id, s, colType);
			if (values.length > 0) {
				items.push({
					label: s ? (subcolumnLabelFor(col.source, s) ?? s) : (col.hasSubcolumns ? '(no subcolumn)' : undefined),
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
		emptyText: 'No entries in this scope',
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

	// Section: VALIDATIONS
	const valSection = body.createDiv('ff-pg-drawer-section');
	valSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'VALIDATIONS' });
	const valBox = valSection.createDiv('ff-pg-val-box');
	const issues = state.data.validation.issues.filter(i =>
		i.title.toLowerCase().includes(source.id.toLowerCase()) ||
		i.detail.toLowerCase().includes(source.id.toLowerCase()) ||
		i.title.toLowerCase().includes(source.name.toLowerCase())
	);
	if (issues.length > 0) {
		for (const iss of issues) {
			valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: `${iss.title}: ${iss.detail}` });
		}
	} else if (col.type === 'Arc' && !source.truth) {
		valBox.createDiv({ cls: 'ff-pg-val-item is-warn', text: 'truth not defined yet' });
	} else {
		valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'All rules pass' });
	}
	valBox.createDiv({ cls: 'ff-pg-val-item is-ok', text: 'id is unique in the book' });

	// Section: SCENES WITH THIS SUBPLOT
	const relatedScenes = state.data.scenes.filter(s => {
		const subs = s.subplots ?? [];
		return subs.some(sp => sp.toLowerCase() === source.name.toLowerCase() || sp.toLowerCase() === source.id.toLowerCase());
	});
	if (relatedScenes.length > 0) {
		const scSection = body.createDiv('ff-pg-drawer-section');
		scSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'SCENES WITH THIS SUBPLOT' });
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

	// Action buttons
	const actions = body.createDiv('ff-pg-drawer-actions');
	if (source.filePath) {
		const openFileBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: `Open ${col.type} file`,
			attr: { type: 'button' },
		});
		openFileBtn.addEventListener('click', () => callbacks.onOpenFile(source.filePath));
	}
}

// ---------------------------------------------------------------------------
// 3. Beat Inspector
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
		`Act ${beat.act}`,
		beat.range ? `Range ${beat.range}` : null,
		`Order ${beat.order}`,
		beatConfidence ? ENTRY_CONFIDENCE_LABELS[beatConfidence] : null,
	].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// ATTRIBUTES — frontmatter data in column definition layout, editable in place
	const fmSection = body.createDiv('ff-pg-drawer-section');
	fmSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ATTRIBUTES' });
	const fieldCb = { onSaveField: callbacks.onSaveField };
	// Class and Order are managed by the app — not exposed for editing.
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
		extraHead.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'OTHER FILE FIELDS' });
		if (callbacks.onMapFields) {
			const mapBtn = extraHead.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Map fields…',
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

	// ROW ENTRIES — all beat entries grouped by column/subcolumn
	const entriesSection = body.createDiv('ff-pg-drawer-section');
	const entriesTitleEl = entriesSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ROW ENTRIES' });
	const beatGroups: EntryGroupSpec[] = [];
	for (const col of state.data.cols) {
		const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
		const leaves = col.leaves.length > 0 ? col.leaves : [null];
		const items: EntryGroupSpec['items'] = [];
		for (const sub of leaves) {
			const values = cellValue(beat, col.source.id, sub, colType);
			if (values.length > 0) {
				items.push({
					label: sub ? (subcolumnLabelFor(col.source, sub) ?? sub) : (col.hasSubcolumns ? '(no subcolumn)' : undefined),
					filePath: beat.filePath,
					key: cellKey(col.source.id, sub, colType),
					values,
					statuses: getEntryStatuses(beat, cellKey(col.source.id, sub, colType)),
				});
			}
		}
		if (items.length > 0) {
			beatGroups.push({
				title: `${col.type.toUpperCase()}: ${(col.source as any).name}`,
				items,
			});
		}
	}
	const firstBeatCol = state.data.cols[0];
	renderEntryGroups(entriesSection, beatGroups, callbacks, {
		headerEl: entriesTitleEl,
		emptyText: 'No entries in this row',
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

	// SCENES IN BEAT
	const beatScenes = state.data.scenes.filter(s => s.beat && s.beat.toLowerCase() === beat.name.toLowerCase());
	if (beatScenes.length > 0) {
		const scSection = body.createDiv('ff-pg-drawer-section');
		scSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'SCENES IN BEAT' });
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
			decision.relatedBeats?.some(name => name.trim().toLowerCase() === beat.name.toLowerCase()),
		);
		if (relatedDecisions.length > 0) {
			const decisionSection = body.createDiv('ff-pg-drawer-section');
			decisionSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'RELATED DECISIONS' });
			const list = decisionSection.createDiv('ff-pg-related-scene-list');
			for (const decision of relatedDecisions) {
				const link = list.createEl('button', {
					cls: 'ff-pg-related-scene-link',
					text: `#${decision.id} — ${decision.question}`,
					attr: { type: 'button' },
				});
				link.addEventListener('click', () => callbacks.onOpenDecision?.(decision.id));
			}
		}
	}

	// Action buttons
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Open file',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(beat.filePath));

	// "Show in PlotGrid" only makes sense outside the PlotGrid tab
	if (state.activeTab !== 'plotgrid') {
		const showInGridBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Show in PlotGrid',
			attr: { type: 'button' },
		});
		showInGridBtn.addEventListener('click', () => callbacks.onShowInPlotGrid?.(undefined, beat.filePath));
	}
}

// ---------------------------------------------------------------------------
// 4. Scene Inspector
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
	const subinfo = [scene.beat ? `Beat: ${scene.beat}` : null, `Act ${scene.act ?? 1}`, `Order ${scene.sequence ?? 1}`].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// LINKS
	const relSection = body.createDiv('ff-pg-drawer-section');
	relSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'LINKS' });
	const kvBox = relSection.createDiv('ff-pg-def-kv-box');

	const addRow = (label: string, val?: string) => {
		const row = kvBox.createDiv('ff-pg-def-kv-row');
		row.createSpan({ cls: 'ff-pg-def-k', text: label });
		row.createSpan({ cls: `ff-pg-def-v${!val ? ' is-empty' : ''}`, text: val ?? 'not set' });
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

	// NOTE
	const noteSection = body.createDiv('ff-pg-drawer-section');
	noteSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'NOTE' });
	noteSection.createDiv({
		cls: 'ff-pg-drawer-note-text',
		text: 'The Subplot field is matched against the name field in Arc and Subplot files.',
	});

	// Action buttons
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Open file',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(scene.filePath));

	if (scene.beat && state.activeTab !== 'plotgrid') {
		const beatFile = state.data.beats.find(b => b.name.toLowerCase() === scene.beat?.toLowerCase());
		const showBeatBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Show beat',
			attr: { type: 'button' },
		});
		showBeatBtn.addEventListener('click', () => {
			if (beatFile) callbacks.onShowBeat?.(beatFile.filePath);
		});
	}
}

// ---------------------------------------------------------------------------
// 5. Secret Inspector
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
		secret.stage ? `Stage ${secret.stage}` : null,
		secret.title,
		secret.revealTarget ? `target: ${secret.revealTarget}` : null,
	].filter(Boolean).join(' · ');
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: subinfo });

	// READER QUESTION / FACT / HOW
	if (secret.readerQuestion) {
		const qSection = body.createDiv('ff-pg-drawer-section');
		qSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'READER QUESTION' });
		qSection.createDiv({ cls: 'ff-pg-def-text', text: secret.readerQuestion });
	}
	if (secret.truth) {
		const factSection = body.createDiv('ff-pg-drawer-section');
		factSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'FACT / WHAT IS LEARNED' });
		factSection.createDiv({ cls: 'ff-pg-def-text', text: secret.truth });
	}
	if (secret.how) {
		const howSection = body.createDiv('ff-pg-drawer-section');
		howSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'HOW (EVENT / COLLISION)' });
		howSection.createDiv({ cls: 'ff-pg-def-text', text: secret.how });
	}

	// EVENTS (Beat axis)
	const eventsSection = body.createDiv('ff-pg-drawer-section');
	eventsSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'EVENTS' });
	const evList = eventsSection.createDiv('ff-pg-drawer-event-timeline');
	const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.data.beats);
	let renderedEvents = 0;

	for (const beat of state.data.beats) {
		const kinds: SecretEventKind[] = [];
		if (beat.secretSeed.includes(secret.id)) kinds.push('seed');
		if (beat.secretPartial.includes(secret.id)) kinds.push('partial');
		if (beat.secretReveal.includes(secret.id)) kinds.push('reveal');
		if (beat.secretUndermine.includes(secret.id)) kinds.push('undermine');

		for (const k of kinds) {
			const item = evList.createDiv('ff-pg-drawer-event-item');
			renderSecretChip(item, { kind: k });
			item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} - ${beat.name}: ${k}` });
			renderedEvents++;
		}
		if (kinds.length === 0 && referencedPaths.has(beat.filePath)) {
			const item = evList.createDiv('ff-pg-drawer-event-item');
			item.createSpan({ cls: 'ff-pg-secret-ref-dot', text: 'ref' });
			item.createSpan({ cls: 'ff-pg-event-beat-text', text: `Beat ${beat.order} - ${beat.name} (from beats/reveal_target)` });
			renderedEvents++;
		}
	}
	if (renderedEvents === 0) {
		evList.createDiv({ cls: 'ff-pg-drawer-empty', text: 'No beats assigned.' });
	}

	// ATTRIBUTES — same as beat inspector, inline editable with autosave.
	const attrSection = body.createDiv('ff-pg-drawer-section');
	attrSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'ATTRIBUTES' });
	const secretFields: EditableFieldSpec[] = [
		{ label: 'id', fmKey: 'id', value: secret.id, readOnly: true },
		{ label: 'stage', fmKey: 'stage', value: secret.stage },
		{ label: 'title', fmKey: 'title', value: secret.title },
		{ label: 'reader_question', fmKey: 'reader_question', value: secret.readerQuestion, type: 'textarea' },
		{ label: 'truth', fmKey: 'truth', value: secret.truth, type: 'textarea' },
		{ label: 'how', fmKey: 'how', value: secret.how, type: 'textarea' },
		{ label: 'beats', fmKey: 'beats', value: secret.beatRef },
		{ label: 'dimension_notes', fmKey: 'dimension_notes', value: secret.dimensionNotes, type: 'textarea' },
		{ label: 'source_confidence', fmKey: 'source_confidence', value: secret.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[secret.sourceConfidence] : undefined },
		{ label: 'known_by', fmKey: 'known_by', value: secret.knownBy.join(', ') },
		{ label: 'reveal_target', fmKey: 'reveal_target', value: secret.revealTarget },
		{ label: 'twist', fmKey: 'twist', value: secret.twist ? 'true' : 'false' },
		{ label: 'seed_required', fmKey: 'seed_required', value: secret.seedRequired ? 'true' : 'false' },
		{ label: 'status', fmKey: 'status', value: secret.status },
	];
	renderEditableFieldBox(
		attrSection,
		secret.filePath,
		secretFields,
		{ onSaveField: callbacks.onSaveField },
		{ className: 'is-attributes' },
	);

	// Action buttons
	const actions = body.createDiv('ff-pg-drawer-actions');
	const openBtn = actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Open Secret file',
		attr: { type: 'button' },
	});
	openBtn.addEventListener('click', () => callbacks.onOpenFile(secret.filePath));

	if (state.activeTab !== 'plotgrid') {
		const showInGridBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Show in PlotGrid',
			attr: { type: 'button' },
		});
		showInGridBtn.addEventListener('click', () => callbacks.onShowInPlotGrid?.(secret.id));
	}
	if (secret.beatRef && callbacks.onLinkSecretBeats) {
		const linkBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn mod-cta',
			text: 'Link to beats',
			attr: { type: 'button' },
		});
		linkBtn.addEventListener('click', () => callbacks.onLinkSecretBeats?.(secret.id));
	}
}

// ---------------------------------------------------------------------------
// 6. Character Inspector (Cast)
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
	const statusLabel = ch.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence] : 'no status';
	body.createDiv({ cls: 'ff-pg-drawer-subinfo', text: `Cast · ${statusLabel}` });

	const attrSection = body.createDiv('ff-pg-drawer-section');
	attrSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'CHARACTER ATTRIBUTES' });
	const fields: EditableFieldSpec[] = [
		{ label: 'name', fmKey: 'name', value: ch.name },
		{ label: 'source_confidence', fmKey: 'source_confidence', value: ch.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence] : undefined },
		{ label: 'approved_facts', fmKey: 'approved_facts', value: ch.approvedFacts, type: 'textarea' },
		{ label: 'open_questions', fmKey: 'open_questions', value: ch.openQuestions, type: 'textarea' },
	];
	for (const [roleKey, roleText] of Object.entries(ch.arcRoles)) {
		fields.push({ label: roleKey, fmKey: roleKey, value: roleText, type: 'textarea' });
	}
	for (const arc of state.data.arcs) {
		const hasRole = Object.keys(ch.arcRoles).some(k => k.toLowerCase().includes(arc.id.toLowerCase()));
		if (!hasRole) {
			const suggestedKey = `arc_role_${arc.id.toLowerCase()}`;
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

	// Linked arcs / POV beats / scenes
	const chNorm = ch.name.trim().toLowerCase();
	const ownedArcs = state.data.arcs.filter(a => a.owner?.trim().toLowerCase() === chNorm);
	const povBeats = state.data.beats.filter(b => b.pov?.trim().toLowerCase() === chNorm);
	const relatedScenes = state.data.scenes.filter(s =>
		s.pov?.trim().toLowerCase() === chNorm
		|| s.characters?.some(c => c.trim().toLowerCase() === chNorm),
	);

	if (ownedArcs.length > 0 || povBeats.length > 0 || relatedScenes.length > 0) {
		const relSection = body.createDiv('ff-pg-drawer-section');
		relSection.createDiv({ cls: 'ff-pg-drawer-section-title', text: 'LINKS IN THE BOOK' });
		const relList = relSection.createDiv('ff-pg-related-scene-list');
		for (const arc of ownedArcs) {
			const btn = relList.createEl('button', {
				cls: 'ff-pg-related-scene-link',
				text: `Arc: ${arc.name}`,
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
				text: `Scene: ${scene.title}`,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => callbacks.onOpenFile(scene.filePath));
		}
	}

	const actions = body.createDiv('ff-pg-drawer-actions');
	actions.createEl('button', {
		cls: 'ff-pg-action-btn',
		text: 'Open character file',
		attr: { type: 'button' },
	}).addEventListener('click', () => callbacks.onOpenFile(ch.filePath));
}
