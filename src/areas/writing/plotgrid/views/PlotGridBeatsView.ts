import type { PlotGridState } from '../state/PlotGridState';
import { renderTensionTempoBars } from '../components/TensionTempoBars';
import { renderSecretChip } from '../components/SecretChip';
import { cellValue } from '../../../../services/PlotGridReader';
import {
	isTrajectoryValueFormat,
	parseTrajectoryValue,
} from '../../../../services/plotGridMappingLogic';
import { renderCellEntriesInteractive } from '../components/CellEntryRenderer';
import { addResizableTableColumns } from '../components/ColumnResizer';
import type { SecretEventKind } from '../../../../models/Secret';
import { ENTRY_CONFIDENCE_LABELS, parseEntryConfidence } from '../../../../models/EntryConfidence';
import { addCtrlWheelZoom } from './PlotGridMatrixView';
import { renderNotionTh } from '../components/NotionTableHeader';

export interface PlotGridBeatsViewCallbacks {
	onSelectBeat: (beatFilePath: string) => void;
	onEditBeat?: (beatFilePath: string) => void;
	onSelectSecret: (secretId: string) => void;
	onMapFields?: () => void;
}

function statusPillClass(raw: string): string {
	const norm = raw.trim().toLowerCase();
	if (norm === 'approved' || norm === 'zatw' || norm.startsWith('pewn')) return 'is-pewne';
	if (norm.startsWith('cz') || norm === 'partial') return 'is-czesciowo';
	if (norm === 'proposed' || norm === 'prop' || norm.startsWith('rob')) return 'is-robocze';
	if (norm === 'open' || norm === 'otwarte' || norm.startsWith('pust')) return 'is-puste';
	return `is-${norm}`;
}

export function renderPlotGridBeatsView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridBeatsViewCallbacks,
): HTMLElement {
	const scrollWrap = container.createDiv('ff-pg-scroll-wrap');

	if (state.detectedBeatFields.length > 0 && callbacks.onMapFields) {
		const banner = scrollWrap.createDiv('ff-pg-detected-banner');
		const preview = state.detectedBeatFields.slice(0, 5).join(', ');
		const rest = state.detectedBeatFields.length > 5
			? ` (+${state.detectedBeatFields.length - 5})`
			: '';
		banner.createSpan({
			cls: 'ff-pg-detected-banner-text',
			text: `Wykryto ${state.detectedBeatFields.length} niezmapowanych pól w plikach Beat: ${preview}${rest}.`,
		});
		const btn = banner.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: 'Mapuj pola…',
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => callbacks.onMapFields!());
	}

	const beats = state.data.beats;
	const hasRange = beats.some(b => Boolean(b.range));
	const hasTensionPacing = beats.some(b => b.tension != null || b.pacing != null);

	// Zbierz widoczne kolumny zmapowanych atrybutów w kolejności z konfiguracji książki
	const attrCols: Array<{ key: string; label: string }> = [];
	const seenAttr = new Set<string>();
	for (const mapping of state.fieldMappings) {
		if (mapping.typ !== 'attribute' || mapping.pokazWTabeli === false) continue;
		if (seenAttr.has(mapping.pole)) continue;
		seenAttr.add(mapping.pole);
		attrCols.push({ key: mapping.pole, label: mapping.etykieta || mapping.pole });
	}
	for (const b of beats) {
		for (const [key, attr] of Object.entries(b.mappedAttributes ?? {})) {
			if (!attr.showInTable || seenAttr.has(key)) continue;
			seenAttr.add(key);
			attrCols.push({ key, label: attr.label });
		}
	}

	const table = scrollWrap.createEl('table', { cls: 'ff-pg-list-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'type' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-akt', label: 'Akt', icon: 'layers' });
	if (hasRange) renderNotionTh(trHead, { cls: 'ff-pg-th-range', label: 'Range', icon: 'percent' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-purpose', label: 'Purpose', icon: 'align-left' });
	if (hasTensionPacing) renderNotionTh(trHead, { cls: 'ff-pg-th-tension', label: 'Napięcie / Tempo', icon: 'activity' });
	for (const col of attrCols) {
		renderNotionTh(trHead, { cls: 'ff-pg-th-attr', label: col.label, icon: 'sliders-horizontal' });
	}
	renderNotionTh(trHead, { cls: 'ff-pg-th-cells-count', label: 'Komórki', icon: 'grid-3x3' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-secrets', label: 'Sekrety', icon: 'key' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-status', label: 'Status', icon: 'lock' });

	// TBODY
	const tbody = table.createEl('tbody');
	const visibleCols = state.data.cols.filter(col => !state.hiddenCols.has(col.source.id));
	const totalCols = visibleCols.length;

	for (const beat of beats) {
		const isSelected = state.selection?.kind === 'beat' && state.selection.beatFilePath === beat.filePath;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-list-tr${isSelected ? ' is-selected' : ''}`,
		});

		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		const beatNameCell = tr.createEl('td', { cls: 'ff-pg-td-beat' });
		renderCellEntriesInteractive(beatNameCell, [beat.name], '', 3);
		tr.createEl('td', { cls: 'ff-pg-td-akt', text: `Akt ${beat.act}` });
		if (hasRange) {
			tr.createEl('td', { cls: 'ff-pg-td-range', text: beat.range ? `${beat.range}%` : '—' });
		}
		const purposeCell = tr.createEl('td', { cls: 'ff-pg-td-purpose' });
		renderCellEntriesInteractive(
			purposeCell,
			beat.purpose ? [beat.purpose] : [],
			'—',
			3,
		);

		if (hasTensionPacing) {
			const tdTension = tr.createEl('td', { cls: 'ff-pg-td-tension' });
			renderTensionTempoBars(tdTension, {
				tension: beat.tension,
				pacing: beat.pacing,
			});
		}

		for (const col of attrCols) {
			const attr = beat.mappedAttributes?.[col.key];
			const tdAttr = tr.createEl('td', { cls: 'ff-pg-td-attr' });
			if (!attr?.value) {
				tdAttr.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
				continue;
			}
			const trajectory = isTrajectoryValueFormat(attr.value)
				? parseTrajectoryValue(attr.value)
				: null;
			if (trajectory) {
				const tWrap = tdAttr.createDiv('ff-pg-trajectory-wrap');
				const track = tWrap.createDiv('ff-pg-bar-track');
				const fill = track.createDiv('ff-pg-bar-fill ff-pg-fill-trajectory');
				fill.style.width = `${Math.min(100, Math.max(0, (trajectory.value / trajectory.max) * 100))}%`;
				tWrap.createSpan({ cls: 'ff-pg-trajectory-text', text: attr.value });
			} else {
				const qCount = (attr.value.match(/\[\?\]/g) ?? []).length;
				if (qCount > 0) {
					tdAttr.createSpan({ cls: 'ff-pg-q-badge', text: `[?] ${qCount}` });
				}
				const value = tdAttr.createDiv('ff-pg-beat-attr-expandable');
				renderCellEntriesInteractive(value, [attr.value], '', 3);
			}
		}

		// KOMÓRKI (np. 4/6)
		let filledCount = 0;
		for (const col of visibleCols) {
			const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
			const leaves = col.leaves.length > 0 ? col.leaves : [null];
			const isFilled = leaves.some(sub => cellValue(beat, col.source.id, sub, colType).length > 0);
			if (isFilled) filledCount++;
		}
		tr.createEl('td', {
			cls: 'ff-pg-td-cells-count',
			text: `${filledCount}/${totalCols}`,
		});

		// SEKRETY
		const tdSec = tr.createEl('td', { cls: 'ff-pg-td-secrets' });
		const secContainer = tdSec.createDiv('ff-pg-secrets-chips-wrap');
		const allSecKinds: Array<{ id: string; kind: SecretEventKind }> = [
			...beat.sekretZasiew.map(id => ({ id, kind: 'zasiew' as SecretEventKind })),
			...beat.sekretCzesciowo.map(id => ({ id, kind: 'czesciowo' as SecretEventKind })),
			...beat.sekretPelne.map(id => ({ id, kind: 'pelne' as SecretEventKind })),
			...beat.sekretPodwazenie.map(id => ({ id, kind: 'podwazenie' as SecretEventKind })),
		];

		if (allSecKinds.length > 0) {
			for (const sk of allSecKinds) {
				renderSecretChip(secContainer, {
					kind: sk.kind,
					secretId: sk.id,
					interactive: true,
					onClick: () => callbacks.onSelectSecret(sk.id),
				});
			}
		} else {
			secContainer.createSpan({ cls: 'ff-pg-muted-dash', text: 'brak' });
		}

		// STATUS
		const tdStatus = tr.createEl('td', { cls: 'ff-pg-td-status' });
		const confidence = parseEntryConfidence(beat.status);
		const statusText = confidence
			? ENTRY_CONFIDENCE_LABELS[confidence]
			: (beat.stan === 'zatw' ? 'PEWNE' : beat.stan === 'prop' ? 'ROBOCZE' : 'PUSTE');
		tdStatus.createSpan({
			cls: `ff-pg-status-pill ${statusPillClass(statusText)}`,
			text: statusText,
		});

		tr.addEventListener('click', (event) => {
			if (event.target instanceof Element
				&& event.target.closest('.ff-pg-cell-expandable.is-expanded')) return;
			callbacks.onSelectBeat(beat.filePath);
		});
		tr.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			callbacks.onEditBeat?.(beat.filePath);
		});
	}

	addResizableTableColumns(table, state, 'beats');
	return scrollWrap;
}
