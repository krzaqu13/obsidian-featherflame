import { setIcon } from 'obsidian';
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
	left.createEl('h1', { cls: 'ff-arc-header-title', text: 'Łuki postaci' });
	left.createDiv({
		cls: 'ff-arc-header-subtitle',
		text: `Pozycja bohatera na osi Kłamstwo ↔ Prawda w każdym beacie. Szablon: ${opts.profileName}.`,
	});

	const right = header.createDiv('ff-arc-header-actions');

	const seg = right.createDiv('ff-arc-segmented');
	for (const [id, label] of [
		['chart', 'Wykres łuku'],
		['graph', 'Graf relacji'],
	] as const) {
		const btn = seg.createEl('button', {
			cls: `ff-arc-segmented-btn${opts.mode === id ? ' is-active' : ''}`,
			text: label,
			attr: { type: 'button', 'aria-pressed': String(opts.mode === id) },
		});
		btn.addEventListener('click', () => opts.onModeChange(id));
	}

	const exportBtn = right.createEl('button', {
		cls: 'ff-arc-btn-secondary',
		attr: {
			type: 'button',
			title: opts.canExport
				? 'Eksportuj wykres jako samodzielny plik .svg'
				: 'Ustaw co najmniej jedną pozycję, aby wyeksportować wykres',
		},
	});
	if (!opts.canExport) exportBtn.disabled = true;
	setIcon(exportBtn.createSpan('ff-arc-btn-icon'), 'download');
	exportBtn.createSpan({ text: 'Eksportuj wykres' });
	exportBtn.addEventListener('click', () => {
		if (opts.canExport) opts.onExport();
	});

	const newBtn = right.createEl('button', {
		cls: 'ff-arc-btn-primary',
		attr: { type: 'button' },
	});
	setIcon(newBtn.createSpan('ff-arc-btn-icon'), 'plus');
	newBtn.createSpan({ text: 'Nowy łuk' });
	newBtn.addEventListener('click', () => opts.onNewArc());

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
	bar.createSpan({ cls: 'ff-arc-chart-subtitle', text: 'wykres łuku' });

	const toggles = bar.createDiv('ff-arc-chart-toggles');

	const tensionBtn = toggles.createEl('button', {
		cls: `ff-arc-overlay-toggle${opts.showTension ? ' is-active' : ''}`,
		attr: {
			type: 'button',
			'aria-pressed': String(opts.showTension),
			title: opts.hasTensionData ? 'Pokaż lub ukryj krzywą napięcia' : 'Brak wartości napięcia w beatach',
		},
	});
	tensionBtn.disabled = !opts.hasTensionData;
	if (opts.showTension) {
		tensionBtn.style.borderColor = 'color-mix(in srgb, var(--ff-arc-tension) 65%, transparent)';
	}
	const tensionDot = tensionBtn.createSpan('ff-arc-toggle-dot');
	tensionDot.style.color = 'var(--ff-arc-tension)';
	tensionBtn.createSpan({ text: 'Napięcie' });
	tensionBtn.addEventListener('click', () => opts.onToggleTension());

	const pacingBtn = toggles.createEl('button', {
		cls: `ff-arc-overlay-toggle${opts.showPacing ? ' is-active' : ''}`,
		attr: {
			type: 'button',
			'aria-pressed': String(opts.showPacing),
			title: opts.hasPacingData ? 'Pokaż lub ukryj krzywą tempa' : 'Brak wartości tempa w beatach',
		},
	});
	pacingBtn.disabled = !opts.hasPacingData;
	if (opts.showPacing) {
		pacingBtn.style.borderColor = 'color-mix(in srgb, var(--ff-arc-warning) 65%, transparent)';
	}
	const pacingDot = pacingBtn.createSpan('ff-arc-toggle-dot');
	pacingDot.style.color = 'var(--ff-arc-warning)';
	pacingBtn.createSpan({ text: 'Tempo' });
	pacingBtn.addEventListener('click', () => opts.onTogglePacing());

	if (opts.otherArcs.length === 1) {
		const target = opts.otherArcs[0]!;
		const active = opts.comparisonArcId === target.id;
		const compBtn = toggles.createEl('button', {
			cls: `ff-arc-overlay-toggle${active ? ' is-active' : ''}`,
			attr: { type: 'button', 'aria-pressed': String(active) },
		});
		const compColor = target.color || 'var(--ff-arc-ghost)';
		if (active) compBtn.style.borderColor = compColor;
		const compDot = compBtn.createSpan('ff-arc-toggle-dot');
		compDot.style.color = compColor;
		compBtn.createSpan({ text: `Porównaj: ${target.name}` });
		compBtn.addEventListener('click', () => {
			opts.onComparisonChange(active ? undefined : target.id);
		});
	} else if (opts.otherArcs.length > 1) {
		const select = toggles.createEl('select', {
			cls: 'ff-arc-compare-select',
			attr: { 'aria-label': 'Porównaj z innym łukiem' },
		});
		select.createEl('option', { value: '', text: 'Porównaj: Brak' });
		for (const other of opts.otherArcs) {
			const opt = select.createEl('option', {
				value: other.id,
				text: `Porównaj: ${other.name}`,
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

	// Card 1: Zakres zmiany
	const rangeCard = grid.createDiv('ff-arc-stat-card');
	rangeCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Zakres zmiany' });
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
		rangeRow.createSpan({ cls: 'ff-arc-stat-meta', text: 'brak zakresu' });
	}

	// Card 2: Największy skok
	const jumpCard = grid.createDiv('ff-arc-stat-card');
	jumpCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Największy skok' });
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
		jumpRow.createSpan({ cls: 'ff-arc-stat-meta', text: 'za mało punktów' });
	}

	// Card 3: Beaty z pozycją
	const covCard = grid.createDiv('ff-arc-stat-card');
	covCard.createDiv({ cls: 'ff-arc-stat-label', text: 'Beaty z pozycją' });
	const covRow = covCard.createDiv('ff-arc-stat-row');
	covRow.createSpan({
		cls: 'ff-arc-stat-value',
		text: `${stats.coverage.filled} z ${stats.coverage.total}`,
	});
	covRow.createSpan({
		cls: 'ff-arc-stat-meta',
		text: stats.coverage.total === 0
			? 'brak beatów'
			: stats.coverage.missing === 0
				? 'komplet'
				: `brakuje ${stats.coverage.missing}`,
	});

	return grid;
}
