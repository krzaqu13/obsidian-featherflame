import type { PlotGridState } from '../state/PlotGridState';
import type { Character } from '../../../../models/Character';
import { ENTRY_CONFIDENCE_LABELS } from '../../../../models/EntryConfidence';
import { renderNotionTh } from '../components/NotionTableHeader';

export interface PlotGridCharactersViewCallbacks {
	onSelectCharacter: (characterFilePath: string) => void;
	onEditCharacter?: (characterFilePath: string) => void;
	onOpenFile: (filePath: string) => void;
	onRefreshView: () => void;
}

function normAscii(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');
}

interface RoleColumnSpec {
	header: string;
	arcId?: string;
	keys: string[];
}

function buildRoleColumns(state: PlotGridState, characters: Character[]): RoleColumnSpec[] {
	const cols: RoleColumnSpec[] = [];
	const usedKeys = new Set<string>();

	const allRoleKeys = new Set<string>();
	for (const ch of characters) {
		for (const key of Object.keys(ch.roleWLukach)) allRoleKeys.add(key);
	}

	for (const arc of state.data.arcs) {
		const arcNorm = normAscii(arc.id);
		const nameNorm = normAscii(arc.nazwa);
		const matched = [...allRoleKeys].filter(key => {
			const kNorm = normAscii(key);
			return kNorm.endsWith(arcNorm) || (nameNorm && kNorm.includes(nameNorm));
		});
		for (const k of matched) usedKeys.add(k);
		cols.push({
			header: `Rola: ${arc.nazwa}`,
			arcId: arc.id,
			keys: matched.length > 0 ? matched : [`RolaWLuku${arc.id.charAt(0).toUpperCase()}${arc.id.slice(1)}`],
		});
	}

	for (const key of allRoleKeys) {
		if (usedKeys.has(key)) continue;
		const label = key
			.replace(/^RolaWLuku/i, 'Rola w łuku ')
			.replace(/([a-z])([A-Z])/g, '$1 $2')
			.trim();
		cols.push({ header: label, keys: [key] });
	}

	return cols;
}

function getCharacterRoleText(ch: Character, col: RoleColumnSpec): string {
	for (const key of col.keys) {
		if (ch.roleWLukach[key]) return ch.roleWLukach[key]!;
	}
	return '';
}

/** Zakładka Obsada — tabela postaci i ich ról w łukach (Class: Character). */
export function renderPlotGridCharactersView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridCharactersViewCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-scroll-wrap');
	const allCharacters = state.data.characters;

	const toolbar = wrap.createDiv('ff-pg-obsada-toolbar');
	toolbar.createSpan({
		cls: 'ff-pg-badge',
		text: `${allCharacters.length} postaci`,
	});

	const filterGroup = toolbar.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'Wszystkie'],
		['questions', 'Do wymyślenia [?]'],
		['uncertain', 'Niepewne'],
	] as const) {
		const btn = filterGroup.createEl('button', {
			cls: `ff-pg-pill-btn${state.charactersFilter === id ? ' is-active' : ''}`,
			text: label,
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => {
			state.charactersFilter = id;
			callbacks.onRefreshView();
		});
	}

	const search = toolbar.createEl('input', {
		cls: 'ff-pg-obsada-search',
		attr: { type: 'search', placeholder: 'Szukaj postaci lub faktu…' },
	});
	search.value = state.charactersSearch;
	search.addEventListener('input', () => {
		state.charactersSearch = search.value;
		callbacks.onRefreshView();
	});

	if (allCharacters.length === 0) {
		wrap.createDiv({
			cls: 'ff-pg-sidebar-empty',
			text: 'Brak postaci (Class: Character). Użyj „+ Nowa postać” albo wskaż folder Postacie w Ustawieniach Książek.',
		});
		return wrap;
	}

	const roleCols = buildRoleColumns(state, allCharacters);
	const query = state.charactersSearch.trim().toLowerCase();

	const filtered = allCharacters.filter(ch => {
		if (state.charactersFilter === 'questions') {
			const hasQ = Boolean(ch.doWymyslenia)
				|| Object.values(ch.roleWLukach).some(v => v.includes('[?]'))
				|| (ch.pewneFakty?.includes('[?]') ?? false);
			if (!hasQ) return false;
		} else if (state.charactersFilter === 'uncertain') {
			if (ch.statusZrodla === 'pewne') return false;
		}
		if (query) {
			const hay = [
				ch.name,
				ch.pewneFakty ?? '',
				ch.doWymyslenia ?? '',
				...Object.values(ch.roleWLukach),
			].join(' ').toLowerCase();
			if (!hay.includes(query)) return false;
		}
		return true;
	});

	const table = wrap.createEl('table', { cls: 'ff-pg-obsada-table' });
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { label: 'Postać', icon: 'user' });
	for (const col of roleCols) {
		renderNotionTh(trHead, { label: col.header, icon: 'trending-up' });
	}
	renderNotionTh(trHead, { label: 'Pewne fakty', icon: 'check-circle-2' });
	renderNotionTh(trHead, { label: 'Status', icon: 'lock' });
	renderNotionTh(trHead, { label: 'Do wymyślenia [?]', icon: 'help-circle' });

	const tbody = table.createEl('tbody');
	for (const ch of filtered) {
		const isSelected = state.selection?.kind === 'character'
			&& state.selection.characterFilePath === ch.filePath;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-obsada-row${isSelected ? ' is-selected' : ''}`,
		});

		const tdName = tr.createEl('td', { cls: 'ff-pg-obsada-name' });
		tdName.createDiv({ cls: 'ff-pg-obsada-name-text', text: ch.name });
		const isOwnerOf = state.data.arcs.filter(a => a.owner?.toLowerCase() === ch.name.toLowerCase());
		if (isOwnerOf.length > 0) {
			tdName.createSpan({
				cls: 'ff-pg-arc-defs-badge',
				text: isOwnerOf.map(a => a.nazwa).join(', '),
			});
		}

		for (const col of roleCols) {
			const roleText = getCharacterRoleText(ch, col);
			const tdRole = tr.createEl('td', {
				cls: `ff-pg-obsada-role${roleText ? '' : ' is-empty'}`,
				text: roleText || '—',
			});
			if (roleText) tdRole.setAttribute('title', roleText);
		}

		tr.createEl('td', {
			cls: `ff-pg-obsada-facts${ch.pewneFakty ? '' : ' is-empty'}`,
			text: ch.pewneFakty || '—',
		});

		const tdStatus = tr.createEl('td');
		if (ch.statusZrodla) {
			tdStatus.createSpan({
				cls: `ff-pg-status-pill is-${ch.statusZrodla}`,
				text: ENTRY_CONFIDENCE_LABELS[ch.statusZrodla],
			});
		} else {
			tdStatus.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
		}

		const tdQ = tr.createEl('td', { cls: 'ff-pg-obsada-questions' });
		if (ch.doWymyslenia) {
			tdQ.createSpan({ cls: 'ff-pg-q-badge', text: '[?]' });
			tdQ.createSpan({ text: ch.doWymyslenia });
		} else {
			tdQ.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
		}

		tr.addEventListener('click', () => callbacks.onSelectCharacter(ch.filePath));
		tr.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			callbacks.onEditCharacter?.(ch.filePath);
		});
	}

	if (filtered.length === 0) {
		const trEmpty = tbody.createEl('tr');
		trEmpty.createEl('td', {
			cls: 'ff-pg-arc-defs-empty',
			attr: { colspan: String(4 + roleCols.length) },
			text: 'Brak postaci pasujących do filtra.',
		});
	}

	return wrap;
}
