import { Menu } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { createButton } from '../../../ui/button';
import { renderSecretChip } from '../components/SecretChip';
import { renderValidationBoxList } from '../components/ValidationBadge';
import {
	SECRET_EVENT_CHIP_LABELS,
	SECRET_EVENT_CODES,
	SECRET_EVENT_ORDER,
	type SecretEventKind,
} from '../../../models/Secret';
import { ENTRY_CONFIDENCE_LABELS } from '../../../models/EntryConfidence';
import { resolveSecretReferencedBeatPaths } from '../../../services/secretMatchingLogic';
import { renderNotionTh } from '../components/NotionTableHeader';
import { createGridTable } from '../components/GridTable';

export interface PlotGridSecretsViewCallbacks {
	onSelectSecret: (secretId: string) => void;
	onEditSecret?: (secretId: string) => void;
	onSelectBeat?: (beatFilePath: string) => void;
	onToggleSecretEvent?: (beatFilePath: string, secretId: string, kind: SecretEventKind) => Promise<void>;
	onRefreshView?: () => void;
}

export function renderPlotGridSecretsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridSecretsViewCallbacks,
): HTMLElement {
	const scrollWrap = container.createDiv('ff-pg-scroll-wrap');
	const selection = state.readNavigation().selection;
	if (state.readGridView().hiddenSecrets) {
		scrollWrap.createDiv({
			cls: 'ff-pg-sidebar-empty',
			text: 'Secrets are hidden. Turn them on in “View” → “Column visibility”.',
		});
	}
	const viewMode = scrollWrap.createDiv('ff-pg-arc-defs-filters');
	for (const [mode, label] of [['matrix', 'Secrets'], ['ladder', 'Reveal ladder']] as const) {
		createButton(viewMode, 'base', {
			cls: `ff-pg-pill-btn${state.readSecretView().secretsViewMode === mode ? ' is-active' : ''}`,
			text: label,
			onClick: () => {
				state.setSecretsViewMode(mode);
				callbacks.onRefreshView?.();
			},
		});
	}
	if (state.readSecretView().secretsViewMode === 'ladder') {
		renderRevealLadder(scrollWrap, state, callbacks);
		renderValidationBoxList(scrollWrap, state.readGridView().data.validation);
		return scrollWrap;
	}

	// 1. Secrets Matrix Table
	const { table, enableColumnResize } = createGridTable(scrollWrap, state, 'ff-pg-secrets-matrix-table', 'secrets');

	// THEAD: ID, SECRET, 1, 2, 3 ... N
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-secret-id', label: 'ID', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-secret-title', label: 'Secret / Reveal', icon: 'key' });

	for (const beat of state.readGridView().data.beats) {
		const thBeat = trHead.createEl('th', {
			cls: 'ff-pg-th-beat-num',
			text: String(beat.order),
			attr: { title: `${beat.order}. ${beat.name}` },
		});
		thBeat.addEventListener('click', () => {
			callbacks.onSelectBeat?.(beat.filePath);
		});
	}

	// TBODY
	const tbody = table.createEl('tbody');
	for (const secret of state.readGridView().hiddenSecrets ? [] : state.readGridView().data.secrets) {
		const isSelected = selection?.kind === 'secret' && selection.secretId === secret.id;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-secret-tr${isSelected ? ' is-selected' : ''}`,
		});

		// ID
		const tdId = tr.createEl('td', { cls: 'ff-pg-td-secret-id' });
		tdId.createDiv({ text: secret.id });
		if (secret.stage) {
			tdId.createSpan({ cls: 'ff-pg-secret-etap-pill', text: `Stage ${secret.stage}` });
		}

		// SECRET (Title + status + dimension + reveal target)
		const tdTitle = tr.createEl('td', { cls: 'ff-pg-td-secret-desc' });
		const titleRow = tdTitle.createDiv('ff-pg-secret-row-head');
		titleRow.createSpan({ cls: 'ff-pg-secret-row-title', text: secret.title });
		if (secret.sourceConfidence) {
			titleRow.createSpan({
				cls: `ff-pg-status-pill is-${secret.sourceConfidence}`,
				text: ENTRY_CONFIDENCE_LABELS[secret.sourceConfidence],
			});
		}

		const metaParts = [
			secret.dimensionNotes,
			secret.beatRef ? `Beats: ${secret.beatRef}` : null,
		].filter(Boolean);
		if (metaParts.length > 0) {
			tdTitle.createDiv({ cls: 'ff-pg-secret-row-meta', text: metaParts.join(' · ') });
		}
		if (secret.revealTarget) {
			const targetBeat = state.readGridView().data.beats.find(b => b.name.toLowerCase() === secret.revealTarget?.toLowerCase());
			const targetOrderText = targetBeat ? `beat ${targetBeat.order}` : secret.revealTarget;
			tdTitle.createDiv({ cls: 'ff-pg-secret-row-target', text: `reveal target: ${targetOrderText}` });
		}

		const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.readGridView().data.beats);

		// Beat columns 1..N
		for (const beat of state.readGridView().data.beats) {
			const isTargetBeat = secret.revealTarget?.toLowerCase() === beat.name.toLowerCase();
			const isReferenced = referencedPaths.has(beat.filePath);

			const kinds: SecretEventKind[] = [];
			if (beat.secretSeed.includes(secret.id)) kinds.push('seed');
			if (beat.secretPartial.includes(secret.id)) kinds.push('partial');
			if (beat.secretReveal.includes(secret.id)) kinds.push('reveal');
			if (beat.secretUndermine.includes(secret.id)) kinds.push('undermine');

			const tdCell = tr.createEl('td', {
				cls: `ff-pg-secret-event-cell${isTargetBeat ? ' is-reveal-target-cell' : ''}${isReferenced && kinds.length === 0 ? ' is-referenced-cell' : ''}`,
				attr: {
					title: callbacks.onToggleSecretEvent
						? `Click to assign an S/P/R/U event in beat “${beat.name}”`
						: beat.name,
				},
			});

			if (kinds.length > 0) {
				for (const k of kinds) {
					renderSecretChip(tdCell, {
						kind: k,
						isTargetReveal: isTargetBeat && k === 'reveal',
					});
				}
			} else if (isReferenced) {
				tdCell.createSpan({
					cls: 'ff-pg-secret-ref-dot',
					text: isTargetBeat ? 'target' : 'ref',
					attr: { title: secret.how || `Taken from the secret's beats/reveal_target field (${beat.name})` },
				});
			}

			tdCell.addEventListener('click', (e: MouseEvent) => {
				e.stopPropagation();
				if (!callbacks.onToggleSecretEvent) {
					callbacks.onSelectSecret(secret.id);
					return;
				}
				const menu = new Menu();
				for (const kind of SECRET_EVENT_ORDER) {
					const active = kinds.includes(kind);
					menu.addItem(item => item
						.setTitle(`${active ? '✓ ' : ''}${SECRET_EVENT_CODES[kind]} — ${SECRET_EVENT_CHIP_LABELS[kind]}`)
						.onClick(() => {
							void callbacks.onToggleSecretEvent!(beat.filePath, secret.id, kind);
						}));
				}
				menu.addSeparator();
				menu.addItem(item => item
					.setTitle('Show secret details')
					.onClick(() => callbacks.onSelectSecret(secret.id)));
				menu.showAtMouseEvent(e);
			});
		}

		tr.addEventListener('click', () => {
			callbacks.onSelectSecret(secret.id);
		});
		tr.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			callbacks.onEditSecret?.(secret.id);
		});
	}

	enableColumnResize();

	// 2. Table footnote
	const footnote = scrollWrap.createDiv('ff-pg-table-footnote');
	footnote.setText('Click a beat cell to assign S (Seed), P (Partial), R (Reveal) or U (Undermine). “ref”/“target” marks a link from the beats / reveal_target fields in the secret file.');

	// 3. Validation section
	renderValidationBoxList(scrollWrap, state.readGridView().data.validation);

	return scrollWrap;
}

function renderRevealLadder(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridSecretsViewCallbacks,
): void {
	const { table, enableColumnResize } = createGridTable(
		container, state, 'ff-pg-secrets-matrix-table ff-pg-secret-ladder', 'secret-ladder',
	);
	const head = table.createEl('thead').createEl('tr');
	renderNotionTh(head, { cls: 'ff-pg-th-secret-title', label: 'Reveal stage', icon: 'layers' });
	for (const beat of state.readGridView().data.beats) {
		const th = head.createEl('th', {
			cls: 'ff-pg-th-beat-num',
			text: String(beat.order),
			attr: { title: `${beat.order}. ${beat.name}` },
		});
		th.addEventListener('click', () => callbacks.onSelectBeat?.(beat.filePath));
	}

	const standardStages = ['1', '2', '3', '4', '5', '6', 'Rule', 'Frame'];
	const knownStages = new Set(standardStages.map(stage => stage.toLowerCase()));
	const extraStages = Array.from(new Set(state.readGridView().data.secrets
		.map(secret => secret.stage?.trim())
		.filter((stage): stage is string => !!stage && !knownStages.has(stage.toLowerCase()))))
		.sort((a, b) => a.localeCompare(b));
	const stages = [...standardStages, ...extraStages];
	const tbody = table.createEl('tbody');
	for (const stage of stages) {
		const row = tbody.createEl('tr');
		row.createEl('th', { cls: 'ff-pg-td-secret-desc', text: stage });
		const stageSecrets = state.readGridView().hiddenSecrets
			? []
			: state.readGridView().data.secrets.filter(secret => secret.stage?.trim().toLowerCase() === stage.toLowerCase());
		for (const beat of state.readGridView().data.beats) {
			const cell = row.createEl('td', { cls: 'ff-pg-secret-event-cell' });
			for (const secret of stageSecrets) {
				const kinds: SecretEventKind[] = [];
				if (beat.secretSeed.includes(secret.id)) kinds.push('seed');
				if (beat.secretPartial.includes(secret.id)) kinds.push('partial');
				if (beat.secretReveal.includes(secret.id)) kinds.push('reveal');
				if (beat.secretUndermine.includes(secret.id)) kinds.push('undermine');
				for (const kind of kinds) {
					const chip = renderSecretChip(cell, {
						kind,
						secretId: secret.id,
						isTargetReveal: kind === 'reveal'
							&& secret.revealTarget?.toLowerCase() === beat.name.toLowerCase(),
					});
					chip.addEventListener('click', () => callbacks.onSelectSecret(secret.id));
				}
			}
			if (cell.childElementCount === 0) cell.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
		}
	}
	enableColumnResize();
}
