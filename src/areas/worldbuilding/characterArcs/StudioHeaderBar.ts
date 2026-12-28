import { setIcon } from 'obsidian';
import { createButton } from '../../../ui/button';
import type { Arc } from '../../../models/Arc';
import type { ArcAxisStats } from '../../../services/arcAxisLogic';
import { formatSignedAxisValue } from '../../../services/arcAxisLogic';

export type ArcStudioMode = 'chart' | 'graph';

export interface StudioHeaderBarOptions {
	profileName: string;
	mode: ArcStudioMode;
	canExport: boolean;
	onModeChange: (mode: ArcStudioMode) => void;
	onExport: () => void;
	onNewArc: () => void;
}

export function renderStudioHeaderBar(container: HTMLElement, opts: StudioHeaderBarOptions): HTMLElement {
	const header = container.createDiv('ff-arc-header');

	const left = header.createDiv('ff-arc-header-title-wrap');
	left.createEl('h1', { cls: 'ff-arc-header-title', text: 'Character arcs' });
	left.createDiv({
		cls: 'ff-arc-header-subtitle',
		text: `Character position on the Lie ↔ Truth axis in each beat. Profile: ${opts.profileName}.`,
	});

	const right = header.createDiv('ff-arc-header-actions');

	const seg = right.createDiv('ff-arc-segmented');
	for (const [id, label] of [
		['chart', 'Arc chart'],
		['graph', 'Relationship graph'],
	] as const) {
		createButton(seg, 'base', {
			cls: `ff-arc-segmented-btn${opts.mode === id ? ' is-active' : ''}`,
			text: label,
			attr: { 'aria-pressed': String(opts.mode === id) },
			onClick: () => opts.onModeChange(id),
		});
	}

	const exportBtn = createButton(right, 'base', {
		cls: 'ff-arc-btn-secondary',
		title: opts.canExport
			? 'Export chart as a standalone .svg file'
			: 'Set at least one position to export the chart',
		disabled: !opts.canExport,
		onClick: () => {
			if (opts.canExport) opts.onExport();
		},
	});
	setIcon(exportBtn.createSpan('ff-arc-btn-icon'), 'download');
	exportBtn.createSpan({ text: 'Export chart' });

	const newBtn = createButton(right, 'base', {
		cls: 'ff-arc-btn-primary',
		onClick: () => opts.onNewArc(),
	});
	setIcon(newBtn.createSpan('ff-arc-btn-icon'), 'plus');
	newBtn.createSpan({ text: 'New arc' });

	return header;
}

export interface ChartToolbarOptions {
	arc: Arc;
	otherArcs: Arc[];
	showTension: boolean;
	showPacing: boolean;
	hasTensionData: boolean;
	hasPacingData: boolean;
	comparisonArcId?: string;
	onToggleTension: () => void;
	onTogglePacing: () => void;
	onComparisonChange: (arcId: string | undefined) => void;
}

export function renderChartToolbar(container: HTMLElement, opts: ChartToolbarOptions): HTMLElement {
	const bar = container.createDiv('ff-arc-chart-toolbar');

	const swatch = bar.createSpan('ff-arc-swatch is-lg');
	swatch.style.background = opts.arc.color;
	bar.createEl('h2', { cls: 'ff-arc-chart-title', text: opts.arc.name });
	bar.createSpan({ cls: 'ff-arc-chart-subtitle', text: 'arc chart' });

	const toggles = bar.createDiv('ff-arc-chart-toggles');

	const tensionBtn = createButton(toggles, 'base', {
		cls: `ff-arc-overlay-toggle${opts.showTension ? ' is-active' : ''}`,
		attr: {
			'aria-pressed': String(opts.showTension),
		},
		title: opts.hasTensionData ? 'Show or hide tension curve' : 'No tension values in beats',
		disabled: !opts.hasTensionData,
		onClick: () => opts.onToggleTension(),
	});
	if (opts.showTension) {
		tensionBtn.style.borderColor = 'color-mix(in srgb, var(--ff-arc-tension) 65%, transparent)';
	}
	const tensionDot = tensionBtn.createSpan('ff-arc-toggle-dot');
	tensionDot.style.color = 'var(--ff-arc-tension)';
	tensionBtn.createSpan({ text: 'Tension' });

	const pacingBtn = createButton(toggles, 'base', {
		cls: `ff-arc-overlay-toggle${opts.showPacing ? ' is-active' : ''}`,
		attr: {
			'aria-pressed': String(opts.showPacing),
		},
		title: opts.hasPacingData ? 'Show or hide pacing curve' : 'No pacing values in beats',
		disabled: !opts.hasPacingData,
		onClick: () => opts.onTogglePacing(),
	});
	if (opts.showPacing) {
		pacingBtn.style.borderColor = 'color-mix(in srgb, var(--ff-arc-warning) 65%, transparent)';
	}
	const pacingDot = pacingBtn.createSpan('ff-arc-toggle-dot');
	pacingDot.style.color = 'var(--ff-arc-warning)';
	pacingBtn.createSpan({ text: 'Pacing' });

	if (opts.otherArcs.length === 1) {
		const target = opts.otherArcs[0]!;
		const active = opts.comparisonArcId === target.id;
		const compBtn = createButton(toggles, 'base', {
			cls: `ff-arc-overlay-toggle${active ? ' is-active' : ''}`,
			attr: { 'aria-pressed': String(active) },
			onClick: () => opts.onComparisonChange(active ? undefined : target.id),
		});
		const compColor = target.color || 'var(--ff-arc-ghost)';
		if (active) compBtn.style.borderColor = compColor;
		const compDot = compBtn.createSpan('ff-arc-toggle-dot');
		compDot.style.color = compColor;
		compBtn.createSpan({ text: `Compare: ${target.name}` });
	} else if (opts.otherArcs.length > 1) {
		const select = toggles.createEl('select', {
			cls: 'ff-arc-compare-select',
			attr: { 'aria-label': 'Compare with another arc' },
		});
		select.createEl('option', { value: '', text: 'Compare: None' });
		for (const other of opts.otherArcs) {
			const opt = select.createEl('option', {
				value: other.id,
				text: `Compare: ${other.name}`,
			});
			if (other.id === opts.comparisonArcId) opt.selected = true;
		}
		select.addEventListener('change', () => {
			opts.onComparisonChange(select.value || undefined);
		});
	}

	return bar;
}

export function renderChartStatsRow(container: HTMLElement, stats: ArcAxisStats): HTMLElement {
	const grid = container.createDiv('ff-arc-stats-grid');

	// Card 1: Change range
	const rangeCard = grid.createDiv('ff-arc-stat-card');
	rangeCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Change range' });
	const rangeRow = rangeCard.createDiv('ff-arc-stat-row');
	if (stats.range) {
		rangeRow.createSpan({
			cls: 'ff-arc-stat-value',
			text: `${formatSignedAxisValue(stats.range.from)} → ${formatSignedAxisValue(stats.range.to)}`,
		});
		rangeRow.createSpan({
			cls: 'ff-arc-stat-meta',
			text: `Δ ${formatSignedAxisValue(stats.range.delta)}`,
		});
	} else {
		rangeRow.createSpan({ cls: 'ff-arc-stat-value', text: '—' });
		rangeRow.createSpan({ cls: 'ff-arc-stat-meta', text: 'no range' });
	}

	// Card 2: Largest jump
	const jumpCard = grid.createDiv('ff-arc-stat-card');
	jumpCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Largest jump' });
	const jumpRow = jumpCard.createDiv('ff-arc-stat-row');
	if (stats.largestJump) {
		jumpRow.createSpan({
			cls: 'ff-arc-stat-value',
			text: String(stats.largestJump.delta),
		});
		const label = `${stats.largestJump.fromBeat.name} → ${stats.largestJump.toBeat.name}`;
		jumpRow.createSpan({
			cls: 'ff-arc-stat-meta',
			text: label,
			attr: { title: label },
		});
	} else {
		jumpRow.createSpan({ cls: 'ff-arc-stat-value', text: '—' });
		jumpRow.createSpan({ cls: 'ff-arc-stat-meta', text: 'not enough points' });
	}

	// Card 3: Beats with position
	const covCard = grid.createDiv('ff-arc-stat-card');
	covCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Beats with position' });
	const covRow = covCard.createDiv('ff-arc-stat-row');
	covRow.createSpan({
		cls: 'ff-arc-stat-value',
		text: `${stats.coverage.filled} of ${stats.coverage.total}`,
	});
	covRow.createSpan({
		cls: 'ff-arc-stat-meta',
		text: stats.coverage.total === 0
			? 'no beats'
			: stats.coverage.missing === 0
				? 'complete'
				: `${stats.coverage.missing} missing`,
	});

	return grid;
}
