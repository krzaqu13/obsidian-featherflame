import { setIcon } from 'obsidian';
import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import type { Character } from '../../../models/Character';
import type { StructureProfile } from '../../../models/StructureProfile';
import {
	computeArcAxisStats,
	getProfileAnchors,
	type ArcFoundationFieldMeta,
} from '../../../services/arcAxisLogic';
import { renderArcAnchorsGrid } from './ArcAnchorsGrid';
import { renderArcChartCanvas } from './ArcChartSVG';
import { renderStudioFoundationStrip } from './StudioFoundationStrip';
import {
	renderChartStatsRow,
	renderChartToolbar,
	renderStudioHeaderBar,
	type ArcStudioMode,
} from './StudioHeaderBar';
import type { CharactersStudioSelection } from './arcStudioTypes';
import type { ArcElementDef } from '../../../models/StructureProfile';

export interface ArcStudioLayoutOptions {
	arcs: Arc[];
	characters: Character[];
	beats: Beat[];
	profile?: StructureProfile;
	selection: CharactersStudioSelection | null;
	selectedBeatPath?: string;
	mode: ArcStudioMode;
	showTension: boolean;
	showPacing: boolean;
	comparisonArcId?: string;
	onModeChange: (mode: ArcStudioMode) => void;
	onSelectBeat: (beatFilePath: string) => void;
	onSetBeatPosition: (beatFilePath: string, value: number) => void;
	onToggleAnchor: (beatFilePath: string, anchorDef: ArcElementDef) => void;
	onEditFoundationField: (arc: Arc, field: ArcFoundationFieldMeta) => void;
	onCreateArc: (defaultOwner?: string) => void;
	onOpenCharacterFile: (filePath: string) => void;
	onToggleTension: () => void;
	onTogglePacing: () => void;
	onComparisonChange: (arcId: string | undefined) => void;
	onExportChart: () => void;
}

/**
 * Center-only Character Arc Studio layout.
 * - Left column (Arc cards + characters without arcs) lives in `FeatherFlameSidebarView`.
 * - Right column (Beat inspector + validations) lives in `PlotGridDetailsView` ("FeatherFlame sidebar").
 */
export function renderArcStudioLayout(container: HTMLElement, opts: ArcStudioLayoutOptions): HTMLElement {
	const root = container.createDiv('ff-wb-arc-studio');
	const profileName = opts.profile?.name ?? 'Default';
	const sel = opts.selection;
	const activeArc = sel?.kind === 'arc'
		? opts.arcs.find(a => a.id === sel.arcId)
		: undefined;
	const activeCharacter = sel?.kind === 'character'
		? opts.characters.find(c => c.filePath === sel.filePath)
		: undefined;
	const activeBeat = opts.beats.find(b => b.filePath === opts.selectedBeatPath) ?? opts.beats[0];
	const stats = activeArc ? computeArcAxisStats(activeArc.id, opts.beats) : null;
	const canExport = Boolean(activeArc && opts.beats.length > 0 && (stats?.coverage.filled ?? 0) > 0);

	// Header
	renderStudioHeaderBar(root, {
		profileName,
		mode: opts.mode,
		canExport,
		onModeChange: opts.onModeChange,
		onExport: opts.onExportChart,
		onNewArc: () => opts.onCreateArc(activeCharacter?.name),
	});

	const body = root.createDiv('ff-arc-body is-single-col');
	const main = body.createEl('main', { cls: 'ff-arc-main is-full-width' });

	if (opts.mode === 'graph') {
		const ph = main.createDiv('ff-arc-empty-state');
		setIcon(ph.createDiv('feather-flame-placeholder-icon'), 'share-2');
		ph.createEl('h2', { cls: 'ff-arc-empty-state-title', text: 'Relationship graph — coming soon' });
		ph.createEl('p', {
			cls: 'ff-arc-empty-state-desc',
			text: 'This view will show connections between character arcs and their shared story points. Switch back to the arc chart to edit positions and anchors.',
		});
		const backBtn = ph.createEl('button', {
			cls: 'ff-arc-btn-secondary',
			text: 'Back to arc chart',
			attr: { type: 'button' },
		});
		backBtn.addEventListener('click', () => opts.onModeChange('chart'));
		return root;
	}

	// Character without an arc — opens cleanly WITHOUT any arc content
	if (activeCharacter && !activeArc) {
		const card = main.createDiv('ff-arc-panel ff-arc-char-only-card');
		card.createDiv({ cls: 'ff-arc-eyebrow', text: 'Character without arc' });
		card.createEl('h2', { cls: 'ff-arc-char-only-title', text: activeCharacter.name });
		card.createDiv({
			cls: 'ff-arc-char-only-desc',
			text: 'This character does not have an arc yet. You can open its note file or create a new arc for it.',
		});
		const actions = card.createDiv('ff-arc-char-only-actions');
		const openBtn = actions.createEl('button', {
			cls: 'ff-arc-btn-secondary',
			attr: { type: 'button' },
		});
		setIcon(openBtn.createSpan('ff-arc-btn-icon'), 'file-text');
		openBtn.createSpan({ text: 'Open character file' });
		openBtn.addEventListener('click', () => opts.onOpenCharacterFile(activeCharacter.filePath));

		const createBtn = actions.createEl('button', {
			cls: 'ff-arc-btn-primary',
			attr: { type: 'button' },
		});
		setIcon(createBtn.createSpan('ff-arc-btn-icon'), 'plus');
		createBtn.createSpan({ text: 'Create arc' });
		createBtn.addEventListener('click', () => opts.onCreateArc(activeCharacter.name));
		return root;
	}

	if (!activeArc) {
		const empty = main.createDiv('ff-arc-empty-state');
		setIcon(empty.createDiv('feather-flame-placeholder-icon'), 'trending-up');
		empty.createEl('h2', { cls: 'ff-arc-empty-state-title', text: 'Select an arc from the left sidebar' });
		empty.createEl('p', {
			cls: 'ff-arc-empty-state-desc',
			text: 'Add your first character arc with the “New arc” button or next to a character in the left sidebar.',
		});
		const cta = empty.createEl('button', {
			cls: 'ff-arc-btn-primary',
			text: 'New arc',
			attr: { type: 'button' },
		});
		cta.addEventListener('click', () => opts.onCreateArc());
		return root;
	}

	// Foundation strip (8 fields)
	renderStudioFoundationStrip(main, {
		arc: activeArc,
		onEditField: (field) => opts.onEditFoundationField(activeArc, field),
	});

	// Chart & Anchors card
	const chartCard = main.createEl('section', { cls: 'ff-arc-panel is-chart' });
	const otherArcs = opts.arcs.filter(a => a.id !== activeArc.id);
	const comparisonArc = opts.comparisonArcId
		? otherArcs.find(a => a.id === opts.comparisonArcId)
		: undefined;
	const hasTensionData = opts.beats.some(b => typeof b.tension === 'number' && Number.isFinite(b.tension));
	const hasPacingData = opts.beats.some(b => typeof b.pacing === 'number' && Number.isFinite(b.pacing));

	renderChartToolbar(chartCard, {
		arc: activeArc,
		otherArcs,
		showTension: opts.showTension && hasTensionData,
		showPacing: opts.showPacing && hasPacingData,
		hasTensionData,
		hasPacingData,
		comparisonArcId: comparisonArc?.id,
		onToggleTension: opts.onToggleTension,
		onTogglePacing: opts.onTogglePacing,
		onComparisonChange: opts.onComparisonChange,
	});

	if (activeArc.owner) {
		const ownerChar = opts.characters.find(
			c => c.name.trim().toLowerCase() === activeArc.owner?.trim().toLowerCase(),
		);
		if (ownerChar) {
			const ownerRow = chartCard.createDiv({ attr: { style: 'margin-top:-10px;margin-bottom:12px;' } });
			const ownerBtn = ownerRow.createEl('button', {
				cls: 'ff-arc-owner-link',
				text: `Owner: ${activeArc.owner}`,
				attr: { type: 'button', title: 'Open character file' },
			});
			ownerBtn.addEventListener('click', () => opts.onOpenCharacterFile(ownerChar.filePath));
		}
	}

	if (stats) {
		renderChartStatsRow(chartCard, stats);
	}

	const anchors = getProfileAnchors(opts.profile);
	if (opts.beats.length === 0) {
		const emptyBeats = chartCard.createDiv('ff-arc-empty-state');
		emptyBeats.createEl('h3', { cls: 'ff-arc-empty-state-title', text: 'No beats in project' });
		emptyBeats.createEl('p', {
			cls: 'ff-arc-empty-state-desc',
			text: 'Add beat files (Class: Beat) to plot positions on the Lie–Truth axis and manage anchors.',
		});
	} else {
		const scroll = chartCard.createDiv('ff-arc-chart-scroll');
		const inner = scroll.createDiv('ff-arc-chart-inner');
		if (opts.beats.length > 9) {
			inner.style.minWidth = `${132 + opts.beats.length * 88}px`;
		}

		renderArcChartCanvas(inner, {
			arc: activeArc,
			beats: opts.beats,
			selectedBeatPath: activeBeat?.filePath,
			comparisonArc,
			showTension: opts.showTension && hasTensionData,
			showPacing: opts.showPacing && hasPacingData,
			onSelectBeat: opts.onSelectBeat,
			onSetBeatPosition: opts.onSetBeatPosition,
		});

		renderArcAnchorsGrid(inner, {
			arcId: activeArc.id,
			beats: opts.beats,
			anchors,
			selectedBeatPath: activeBeat?.filePath,
			onToggleAnchor: opts.onToggleAnchor,
		});
	}

	return root;
}
