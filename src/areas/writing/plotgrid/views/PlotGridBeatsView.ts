import type { PlotGridState } from '../state/PlotGridState';
import { renderTensionTempoBars } from '../components/TensionTempoBars';
import { renderSecretChip } from '../components/SecretChip';
import { cellKey, cellValue } from '../../../../services/PlotGridReader';
import { parseTrajectoryValue } from '../../../../services/plotGridMappingLogic';
import {
	renderEntryGroups,
	type EntryGroupSpec,
	type EntryEditCallbacks,
} from '../components/EditableEntryList';
import type { SecretEventKind } from '../../../../models/Secret';

export interface PlotGridBeatsViewCallbacks extends EntryEditCallbacks {
	onSelectBeat: (beatFilePath: string) => void;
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

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	trHead.createEl('th', { cls: 'ff-pg-th-num', text: '#' });
	trHead.createEl('th', { cls: 'ff-pg-th-beat', text: 'BEAT' });
	trHead.createEl('th', { cls: 'ff-pg-th-akt', text: 'AKT' });
	if (hasRange) trHead.createEl('th', { cls: 'ff-pg-th-range', text: 'RANGE' });
	trHead.createEl('th', { cls: 'ff-pg-th-purpose', text: 'PURPOSE' });
	if (hasTensionPacing) trHead.createEl('th', { cls: 'ff-pg-th-tension', text: 'NAPIĘCIE, TEMPO' });
	for (const col of attrCols) {
		trHead.createEl('th', { cls: 'ff-pg-th-attr', text: col.label.toUpperCase() });
	}
	trHead.createEl('th', { cls: 'ff-pg-th-cells-count', text: 'KOMÓRKI' });
	trHead.createEl('th', { cls: 'ff-pg-th-secrets', text: 'SEKRETY' });
	trHead.createEl('th', { cls: 'ff-pg-th-status', text: 'STATUS' });

	// TBODY
	const tbody = table.createEl('tbody');
	const visibleCols = state.data.cols.filter(col => !state.hiddenCols.has(col.source.id));
	const totalCols = visibleCols.length;
	const totalTableCols = trHead.children.length;

	for (const beat of beats) {
		const isSelected = state.selection?.kind === 'beat' && state.selection.beatFilePath === beat.filePath;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-list-tr${isSelected ? ' is-selected' : ''}`,
		});

		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(beat.order) });
		tr.createEl('td', { cls: 'ff-pg-td-beat', text: beat.name });
		tr.createEl('td', { cls: 'ff-pg-td-akt', text: `Akt ${beat.act}` });
		if (hasRange) {
			tr.createEl('td', { cls: 'ff-pg-td-range', text: beat.range ? `${beat.range}%` : '—' });
		}
		tr.createEl('td', { cls: 'ff-pg-td-purpose', text: beat.purpose || '—' });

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
			const trajectory = parseTrajectoryValue(attr.value);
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
				const previewText = attr.value.length > 90 ? `${attr.value.slice(0, 87)}…` : attr.value;
				tdAttr.createSpan({ text: previewText, attr: { title: attr.value } });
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
		const statusText = beat.status || (beat.stan === 'zatw' ? 'approved' : beat.stan === 'prop' ? 'proposed' : 'open');
		tdStatus.createSpan({
			cls: `ff-pg-status-pill ${statusPillClass(statusText)}`,
			text: statusText,
		});

		tr.addEventListener('click', () => {
			callbacks.onSelectBeat(beat.filePath);
		});

		// Rozwinięcie wpisów i atrybutów z wiersza beatu (gdy beat jest zaznaczony)
		if (isSelected) {
			const entriesTr = tbody.createEl('tr', { cls: 'ff-pg-beat-entries-tr' });
			const tdEntries = entriesTr.createEl('td', {
				attr: { colspan: String(totalTableCols) },
			});

			const mappedEntries = Object.values(beat.mappedAttributes ?? {});
			if (mappedEntries.length > 0) {
				tdEntries.createDiv({ cls: 'ff-pg-beat-entries-head', text: `ATRYBUTY I OPISY — ${beat.name}` });
				const attrGrid = tdEntries.createDiv('ff-pg-beat-attr-grid');
				for (const item of mappedEntries) {
					const card = attrGrid.createDiv('ff-pg-beat-attr-card');
					card.createDiv({ cls: 'ff-pg-beat-attr-label', text: item.label });
					const valDiv = card.createDiv('ff-pg-beat-attr-value');
					for (const line of item.value.split(/\r?\n/)) {
						valDiv.createDiv({ text: line || ' ' });
					}
				}
			}

			tdEntries.createDiv({ cls: 'ff-pg-beat-entries-head', text: `WPISY — ${beat.name}` });

			const groups: EntryGroupSpec[] = [];
			for (const col of visibleCols) {
				const colType = col.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic';
				const leaves = col.leaves.length > 0 ? col.leaves : [null];
				const items: EntryGroupSpec['items'] = [];
				for (const sub of leaves) {
					const values = cellValue(beat, col.source.id, sub, colType);
					if (values.length > 0) {
						items.push({
							label: sub ?? undefined,
							filePath: beat.filePath,
							key: cellKey(col.source.id, sub, colType),
							values,
						});
					}
				}
				if (items.length > 0) {
					groups.push({
						title: `${col.type.toUpperCase()}: ${(col.source as any).nazwa}`,
						items,
					});
				}
			}
			const firstCol = state.data.cols[0];
			renderEntryGroups(tdEntries, groups, callbacks, {
				emptyText: 'Brak wpisów w tym wierszu',
				addTarget: firstCol
					? {
						filePath: beat.filePath,
						key: cellKey(
							firstCol.source.id,
							firstCol.leaves[0] ?? null,
							firstCol.type.toLowerCase() as 'arc' | 'subplot' | 'mechanic',
						),
					}
					: undefined,
			});
		}
	}

	return scrollWrap;
}
