import { plural } from '../../../i18n';
import { createButton } from '../../../ui/button';
import type { PlotGridState } from '../state/PlotGridState';
import type { Character } from '../../../models/Character';
import { ENTRY_CONFIDENCE_LABELS } from '../../../models/EntryConfidence';
import { renderNotionTh } from '../components/NotionTableHeader';
import { createGridTable } from '../components/GridTable';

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

function buildRoleColumns(state: PlotGridState, characters: readonly Character[]): RoleColumnSpec[] {
	const cols: RoleColumnSpec[] = [];
	const usedKeys = new Set<string>();

	const allRoleKeys = new Set<string>();
	for (const ch of characters) {
		for (const key of Object.keys(ch.arcRoles)) allRoleKeys.add(key);
	}

	for (const arc of state.readGridView().data.arcs) {
		const arcNorm = normAscii(arc.id);
		const nameNorm = normAscii(arc.name);
		const matched = [...allRoleKeys].filter(key => {
			const kNorm = normAscii(key);
			return kNorm.endsWith(arcNorm) || (nameNorm && kNorm.includes(nameNorm));
		});
		for (const k of matched) usedKeys.add(k);
		cols.push({
			header: `Role: ${arc.name}`,
			arcId: arc.id,
			keys: matched.length > 0 ? matched : [`arc_role_${arc.id.toLowerCase()}`],
		});
	}

	for (const key of allRoleKeys) {
		if (usedKeys.has(key)) continue;
		const label = key
			.replace(/^arc_role_/i, 'Role in arc ')
			.replace(/[_-]+/g, ' ')
			.replace(/([a-z])([A-Z])/g, '$1 $2')
			.trim();
		cols.push({ header: label, keys: [key] });
	}

	return cols;
}

function getCharacterRoleText(ch: Character, col: RoleColumnSpec): string {
	for (const key of col.keys) {
		if (ch.arcRoles[key]) return ch.arcRoles[key]!;
	}
	return '';
}

/** Cast tab — table of characters and their roles in arcs (Class: Character). */
export function renderPlotGridCharactersView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridCharactersViewCallbacks,
): HTMLElement {
	const wrap = container.createDiv('ff-pg-scroll-wrap');
	const allCharacters = state.readGridView().data.characters;

	const toolbar = wrap.createDiv('ff-pg-obsada-toolbar');
	toolbar.createSpan({
		cls: 'ff-pg-badge',
		text: plural(allCharacters.length, 'character'),
	});

	const filterGroup = toolbar.createDiv('ff-pg-arc-defs-filters');
	for (const [id, label] of [
		['all', 'All'],
		['questions', 'Open questions [?]'],
		['uncertain', 'Uncertain'],
	] as const) {
		createButton(filterGroup, 'base', {
			cls: `ff-pg-pill-btn${state.readCharacterView().charactersFilter === id ? ' is-active' : ''}`,
			text: label,
			onClick: () => {
				state.setCharactersFilter(id);
				callbacks.onRefreshView();
			},
		});
	}

	const search = toolbar.createEl('input', {
		cls: 'ff-pg-obsada-search',
		attr: { type: 'search', placeholder: 'Search character or fact…' },
	});
	search.value = state.readCharacterView().charactersSearch;
	search.addEventListener('input', () => {
		state.setCharactersSearch(search.value);
		callbacks.onRefreshView();
	});

	if (allCharacters.length === 0) {
		wrap.createDiv({
			cls: 'ff-pg-sidebar-empty',
			text: 'No characters (Class: Character). Use “+ New character” or point to the Characters folder in Book settings.',
		});
		return wrap;
	}

	const roleCols = buildRoleColumns(state, allCharacters);
	const query = state.readCharacterView().charactersSearch.trim().toLowerCase();

	const filtered = allCharacters.filter(ch => {
		if (state.readCharacterView().charactersFilter === 'questions') {
			const hasQ = Boolean(ch.openQuestions)
				|| Object.values(ch.arcRoles).some(v => v.includes('[?]'))
				|| (ch.approvedFacts?.includes('[?]') ?? false);
			if (!hasQ) return false;
		} else if (state.readCharacterView().charactersFilter === 'uncertain') {
			if (ch.sourceConfidence === 'approved') return false;
		}
		if (query) {
			const hay = [
				ch.name,
				ch.approvedFacts ?? '',
				ch.openQuestions ?? '',
				...Object.values(ch.arcRoles),
			].join(' ').toLowerCase();
			if (!hay.includes(query)) return false;
		}
		return true;
	});

	const { table, enableColumnResize } = createGridTable(wrap, state, 'ff-pg-obsada-table', 'characters');
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { label: 'Character', icon: 'user' });
	for (const col of roleCols) {
		renderNotionTh(trHead, { label: col.header, icon: 'trending-up' });
	}
	renderNotionTh(trHead, { label: 'Approved facts', icon: 'check-circle-2' });
	renderNotionTh(trHead, { label: 'Status', icon: 'lock' });
	renderNotionTh(trHead, { label: 'Open questions [?]', icon: 'help-circle' });

	const selection = state.readNavigation().selection;
	const tbody = table.createEl('tbody');
	for (const ch of filtered) {
		const isSelected = selection?.kind === 'character'
			&& selection.characterFilePath === ch.filePath;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-obsada-row${isSelected ? ' is-selected' : ''}`,
		});

		const tdName = tr.createEl('td', { cls: 'ff-pg-obsada-name' });
		tdName.createDiv({ cls: 'ff-pg-obsada-name-text', text: ch.name });
		const isOwnerOf = state.readGridView().data.arcs.filter(a => a.owner?.toLowerCase() === ch.name.toLowerCase());
		if (isOwnerOf.length > 0) {
			tdName.createSpan({
				cls: 'ff-pg-arc-defs-badge',
				text: isOwnerOf.map(a => a.name).join(', '),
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
			cls: `ff-pg-obsada-facts${ch.approvedFacts ? '' : ' is-empty'}`,
			text: ch.approvedFacts || '—',
		});

		const tdStatus = tr.createEl('td');
		if (ch.sourceConfidence) {
			tdStatus.createSpan({
				cls: `ff-pg-status-pill is-${ch.sourceConfidence}`,
				text: ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence],
			});
		} else {
			tdStatus.createSpan({ cls: 'ff-pg-muted-dash', text: '—' });
		}

		const tdQ = tr.createEl('td', { cls: 'ff-pg-obsada-questions' });
		if (ch.openQuestions) {
			tdQ.createSpan({ cls: 'ff-pg-q-badge', text: '[?]' });
			tdQ.createSpan({ text: ch.openQuestions });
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
			text: 'No characters match the filter.',
		});
	}

	enableColumnResize();
	return wrap;
}
