import { Menu } from 'obsidian';
import type { PlotGridState } from '../state/PlotGridState';
import { renderSecretChip } from '../components/SecretChip';
import { renderValidationBoxList } from '../components/ValidationBadge';
import {
	SECRET_EVENT_CHIP_LABELS,
	SECRET_EVENT_CODES,
	SECRET_EVENT_ORDER,
	type SecretEventKind,
} from '../../../../models/Secret';
import { ENTRY_CONFIDENCE_LABELS } from '../../../../models/EntryConfidence';
import { resolveSecretReferencedBeatPaths } from '../../../../services/secretMatchingLogic';
import { renderNotionTh } from '../components/NotionTableHeader';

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
	if (state.hiddenSecrets) {
		scrollWrap.createDiv({
			cls: 'ff-pg-sidebar-empty',
			text: 'Tajemnice są ukryte. Włącz je w menu „Widok" → „Widoczność kolumn".',
		});
	}
	const viewMode = scrollWrap.createDiv('ff-pg-arc-defs-filters');
	for (const [mode, label] of [['matrix', 'Sekrety'], ['ladder', 'Drabina odsłon']] as const) {
		const button = viewMode.createEl('button', {
			cls: `ff-pg-pill-btn${state.secretsViewMode === mode ? ' is-active' : ''}`,
			text: label,
			attr: { type: 'button' },
		});
		button.addEventListener('click', () => {
			state.secretsViewMode = mode;
			callbacks.onRefreshView?.();
		});
	}
	if (state.secretsViewMode === 'ladder') {
		renderRevealLadder(scrollWrap, state, callbacks);
		renderValidationBoxList(scrollWrap, state.data.validation);
		return scrollWrap;
	}

	// 1. Tabela Macierzy Sekretów
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-secrets-matrix-table' });

	// THEAD: ID, SEKRET, 1, 2, 3 ... N
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-secret-id', label: 'ID', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-secret-title', label: 'Sekret / Odsłona', icon: 'key' });

	for (const beat of state.data.beats) {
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
	for (const secret of state.hiddenSecrets ? [] : state.data.secrets) {
		const isSelected = state.selection?.kind === 'secret' && state.selection.secretId === secret.id;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-secret-tr${isSelected ? ' is-selected' : ''}`,
		});

		// ID
		const tdId = tr.createEl('td', { cls: 'ff-pg-td-secret-id' });
		tdId.createDiv({ text: secret.id });
		if (secret.etap) {
			tdId.createSpan({ cls: 'ff-pg-secret-etap-pill', text: `Etap ${secret.etap}` });
		}

		// SEKRET (Tytuł + status + wymiar + cel odsłony)
		const tdTitle = tr.createEl('td', { cls: 'ff-pg-td-secret-desc' });
		const titleRow = tdTitle.createDiv('ff-pg-secret-row-head');
		titleRow.createSpan({ cls: 'ff-pg-secret-row-title', text: secret.tytul });
		if (secret.statusZrodla) {
			titleRow.createSpan({
				cls: `ff-pg-status-pill is-${secret.statusZrodla}`,
				text: ENTRY_CONFIDENCE_LABELS[secret.statusZrodla],
			});
		}

		const metaParts = [
			secret.wymiarIUwagi,
			secret.beatRef ? `Beaty: ${secret.beatRef}` : null,
		].filter(Boolean);
		if (metaParts.length > 0) {
			tdTitle.createDiv({ cls: 'ff-pg-secret-row-meta', text: metaParts.join(' · ') });
		}
		if (secret.revealTarget) {
			const targetBeat = state.data.beats.find(b => b.name.toLowerCase() === secret.revealTarget?.toLowerCase());
			const targetOrderText = targetBeat ? `beat ${targetBeat.order}` : secret.revealTarget;
			tdTitle.createDiv({ cls: 'ff-pg-secret-row-target', text: `cel odsłony: ${targetOrderText}` });
		}

		const referencedPaths = resolveSecretReferencedBeatPaths(secret, state.data.beats);

		// Kolumny beatów 1..N
		for (const beat of state.data.beats) {
			const isTargetBeat = secret.revealTarget?.toLowerCase() === beat.name.toLowerCase();
			const isReferenced = referencedPaths.has(beat.filePath);

			const kinds: SecretEventKind[] = [];
			if (beat.sekretZasiew.includes(secret.id)) kinds.push('zasiew');
			if (beat.sekretCzesciowo.includes(secret.id)) kinds.push('czesciowo');
			if (beat.sekretPelne.includes(secret.id)) kinds.push('pelne');
			if (beat.sekretPodwazenie.includes(secret.id)) kinds.push('podwazenie');

			const tdCell = tr.createEl('td', {
				cls: `ff-pg-secret-event-cell${isTargetBeat ? ' is-reveal-target-cell' : ''}${isReferenced && kinds.length === 0 ? ' is-referenced-cell' : ''}`,
				attr: {
					title: callbacks.onToggleSecretEvent
						? `Kliknij, aby przypisać zdarzenie S/P/R/U w beacie „${beat.name}”`
						: beat.name,
				},
			});

			if (kinds.length > 0) {
				for (const k of kinds) {
					renderSecretChip(tdCell, {
						kind: k,
						isTargetReveal: isTargetBeat && k === 'pelne',
					});
				}
			} else if (isReferenced) {
				tdCell.createSpan({
					cls: 'ff-pg-secret-ref-dot',
					text: isTargetBeat ? 'cel' : 'ref',
					attr: { title: secret.jak || `Wskazane z pola Beat/reveal_target sekretu (${beat.name})` },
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
					.setTitle('Pokaż szczegóły sekretu')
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

	// 2. Podpis pod tabelą
	const footnote = scrollWrap.createDiv('ff-pg-table-footnote');
	footnote.setText('Kliknij komórkę beatu, aby przypisać S (Zasiew), P (Częściowo), R (Pełna) lub U (Podważenie). „ref”/„cel” oznacza powiązanie z pól Beat / reveal_target w pliku sekretu.');

	// 3. Sekcja Walidacji
	renderValidationBoxList(scrollWrap, state.data.validation);

	return scrollWrap;
}

function renderRevealLadder(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridSecretsViewCallbacks,
): void {
	const table = container.createEl('table', { cls: 'ff-pg-secrets-matrix-table ff-pg-secret-ladder' });
	const head = table.createEl('thead').createEl('tr');
	renderNotionTh(head, { cls: 'ff-pg-th-secret-title', label: 'Etap odsłony', icon: 'layers' });
	for (const beat of state.data.beats) {
		const th = head.createEl('th', {
			cls: 'ff-pg-th-beat-num',
			text: String(beat.order),
			attr: { title: `${beat.order}. ${beat.name}` },
		});
		th.addEventListener('click', () => callbacks.onSelectBeat?.(beat.filePath));
	}

	const standardStages = ['1', '2', '3', '4', '5', '6', 'Zasada', 'Ramy'];
	const knownStages = new Set(standardStages.map(stage => stage.toLowerCase()));
	const extraStages = Array.from(new Set(state.data.secrets
		.map(secret => secret.etap?.trim())
		.filter((stage): stage is string => !!stage && !knownStages.has(stage.toLowerCase()))))
		.sort((a, b) => a.localeCompare(b, 'pl'));
	const stages = [...standardStages, ...extraStages];
	const tbody = table.createEl('tbody');
	for (const stage of stages) {
		const row = tbody.createEl('tr');
		row.createEl('th', { cls: 'ff-pg-td-secret-desc', text: stage });
		const stageSecrets = state.hiddenSecrets
			? []
			: state.data.secrets.filter(secret => secret.etap?.trim().toLowerCase() === stage.toLowerCase());
		for (const beat of state.data.beats) {
			const cell = row.createEl('td', { cls: 'ff-pg-secret-event-cell' });
			for (const secret of stageSecrets) {
				const kinds: SecretEventKind[] = [];
				if (beat.sekretZasiew.includes(secret.id)) kinds.push('zasiew');
				if (beat.sekretCzesciowo.includes(secret.id)) kinds.push('czesciowo');
				if (beat.sekretPelne.includes(secret.id)) kinds.push('pelne');
				if (beat.sekretPodwazenie.includes(secret.id)) kinds.push('podwazenie');
				for (const kind of kinds) {
					const chip = renderSecretChip(cell, {
						kind,
						secretId: secret.id,
						isTargetReveal: kind === 'pelne'
							&& secret.revealTarget?.toLowerCase() === beat.name.toLowerCase(),
					});
					chip.addEventListener('click', () => callbacks.onSelectSecret(secret.id));
				}
			}
			if (cell.childElementCount === 0) cell.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
		}
	}
}
