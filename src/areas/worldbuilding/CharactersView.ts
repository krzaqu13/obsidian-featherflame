import { Notice, setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import type { Arc } from '../../models/Arc';
import { BOOK_ROLES } from '../../models/BookConfig';
import type { Character } from '../../models/Character';
import { ENTRY_CONFIDENCE_LABELS } from '../../models/EntryConfidence';
import { PlotGridReader } from '../../services/PlotGridReader';
import {
	collectArcAspectNames,
	resolveArcFoundationValue,
} from '../../services/arcDefinitionLogic';
import { ArcDefinitionWriter } from '../../services/arcDefinitionWriter';
import { saveFrontmatterField } from '../../services/frontmatterFieldWriter';
import { plural } from '../../i18n';
import {
	arcHasOpenQuestions,
	findCharacterOwnedArcs,
	findUnownedArcs,
	resolveCharactersFocus,
	statusClassSlug,
	type CharactersSelection,
} from '../../services/worldCharactersLogic';
import { ArcDefinitionModal } from '../writing/plotgrid/components/ArcDefinitionModal';
import { renderArcFoundationCards } from '../writing/plotgrid/components/ArcFoundationCards';
import { CreateEntityModal } from '../writing/plotgrid/components/CreateEntityModal';
import {
	renderEditableFieldBox,
	type EditableFieldSpec,
	type EditableFieldType,
} from '../writing/plotgrid/components/EditableFieldRow';
import { getEntitySpec } from '../writing/plotgrid/entitySpecs';
import { FEATHER_FLAME_EVENT_DATA_CHANGED } from '../../constants';

export class CharactersView {
	private plugin: FeatherFlamePlugin;
	private container: HTMLElement;
	private onStateChange?: () => void;
	private readonly arcDefinitionWriter: ArcDefinitionWriter;

	private characters: Character[] = [];
	private arcs: Arc[] = [];
	private selection: CharactersSelection | null = null;
	private selectedArcByCharacter = new Map<string, string>();
	private searchQuery = '';
	private rosterFilter: 'all' | 'questions' = 'all';
	private defsFilter: 'all' | 'questions' | 'uncertain' = 'all';
	private shouldScrollToDefs = false;
	public isLoaded = false;
	private loading = false;

	constructor(
		plugin: FeatherFlamePlugin,
		container: HTMLElement,
		onStateChange?: () => void,
	) {
		this.plugin = plugin;
		this.container = container;
		this.onStateChange = onStateChange;
		this.arcDefinitionWriter = new ArcDefinitionWriter(plugin.app, plugin);
	}

	setContainer(container: HTMLElement): void {
		this.container = container;
	}

	invalidate(): void {
		this.isLoaded = false;
	}

	render(): void {
		const focus = this.plugin.consumePendingCharactersFocus();
		if (focus) {
			this.shouldScrollToDefs = true;
			if (this.isLoaded) {
				const resolved = resolveCharactersFocus(this.characters, this.arcs, focus);
				if (resolved) {
					this.applySelection(resolved);
				}
			} else {
				this.pendingFocus = focus;
			}
		}

		this.container.empty();
		this.container.addClass('ff-wb-characters-root');

		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) {
			this.renderSetupNotice('Select an active book in settings to browse characters and their arcs.');
			return;
		}

		if (!this.isLoaded) {
			if (!this.loading) {
				this.loading = true;
				void this.loadData().finally(() => {
					this.loading = false;
				});
			}
			return;
		}

		this.renderContent();
	}

	private pendingFocus: { ownerName?: string; arcId?: string } | null = null;

	async reload(): Promise<void> {
		this.isLoaded = false;
		if (this.loading) return;
		this.loading = true;
		try {
			await this.loadData();
		} finally {
			this.loading = false;
		}
	}

	buildTopbarControls(rightEl: HTMLElement): void {
		rightEl.empty();

		const activeArc = this.getActiveArcForSelection();
		const plotgridBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-mode-btn',
			attr: {
				type: 'button',
				title: 'Go to the Arcs table in PlotGrid',
			},
		});
		setIcon(plotgridBtn.createSpan(), 'trending-up');
		plotgridBtn.createSpan({ text: 'PlotGrid: Arcs' });
		plotgridBtn.addEventListener('click', () => {
			void this.plugin.openPlotGridArc(activeArc?.id);
		});

		const refreshBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: {
				type: 'button',
				'aria-label': 'Rescan',
				title: 'Refresh characters and arcs',
			},
		});
		setIcon(refreshBtn, 'refresh-cw');
		refreshBtn.addEventListener('click', () => {
			new Notice('Refreshing characters and arcs...');
			void this.reload();
		});

		rightEl.createDiv('feather-flame-topbar-separator');

		const newBtn = rightEl.createEl('button', {
			cls: 'feather-flame-topbar-btn-primary',
			attr: { type: 'button' },
		});
		setIcon(newBtn.createSpan(), 'plus');
		newBtn.createSpan({ text: 'New character' });
		newBtn.addEventListener('click', () => this.openCreateEntity('Character'));
	}

	private async loadData(): Promise<void> {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project?.rootFolder) return;

		const root = project.rootFolder.replace(/\\/g, '/').replace(/\/$/, '');
		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const bookConfig = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		const folders: Partial<Record<string, string[]>> = {};
		for (const role of BOOK_ROLES) {
			const folder = bookConfig?.folders?.[role];
			if (folder) folders[role] = [folder];
		}

		const reader = new PlotGridReader(this.plugin.app, root, {
			folders,
			systemFieldMap: bookConfig?.systemFieldMap,
			fieldMappings: bookConfig?.fieldMappings ?? [],
		});

		this.characters = reader.readCharacters();
		this.arcs = await reader.readArcs();
		this.isLoaded = true;

		if (this.pendingFocus) {
			const resolved = resolveCharactersFocus(this.characters, this.arcs, this.pendingFocus);
			this.pendingFocus = null;
			if (resolved) {
				this.applySelection(resolved);
			}
		}

		this.ensureValidSelection();
		this.renderContent();
		this.onStateChange?.();
	}

	private applySelection(next: CharactersSelection): void {
		this.selection = next;
		if (next.kind === 'character' && next.arcId) {
			this.selectedArcByCharacter.set(next.filePath, next.arcId);
		}
	}

	private ensureValidSelection(): void {
		const sel = this.selection;
		if (sel?.kind === 'character') {
			if (this.characters.some(c => c.filePath === sel.filePath)) return;
		} else if (sel?.kind === 'arc') {
			if (this.arcs.some(a => a.id === sel.arcId)) return;
		}

		const firstChar = this.characters[0];
		if (firstChar) {
			this.selection = { kind: 'character', filePath: firstChar.filePath };
			return;
		}
		const unowned = findUnownedArcs(this.characters, this.arcs);
		if (unowned[0]) {
			this.selection = { kind: 'arc', arcId: unowned[0].id };
			return;
		}
		this.selection = null;
	}

	private getActiveArcForSelection(): Arc | undefined {
		const sel = this.selection;
		if (sel?.kind === 'arc') {
			return this.arcs.find(a => a.id === sel.arcId);
		}
		if (sel?.kind === 'character') {
			const ch = this.characters.find(c => c.filePath === sel.filePath);
			if (!ch) return undefined;
			const owned = findCharacterOwnedArcs(ch, this.arcs);
			const pickedId = this.selectedArcByCharacter.get(ch.filePath);
			return owned.find(a => a.id === pickedId) ?? owned[0];
		}
		return this.arcs[0];
	}

	private renderContent(): void {
		this.container.empty();
		this.container.addClass('ff-wb-characters-root');

		const unownedArcs = findUnownedArcs(this.characters, this.arcs);
		if (this.characters.length === 0 && unownedArcs.length === 0) {
			const empty = this.container.createDiv('feather-flame-placeholder');
			setIcon(empty.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'users');
			empty.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'No characters or arcs' });
			empty.createEl('p', {
				cls: 'feather-flame-placeholder-subtitle',
				text: 'Add your first character (Class: Character) or arc (Class: Arc) to manage foundations, definitions, and aspects.',
			});
			const btnRow = empty.createDiv('ff-wb-empty-actions');
			const addCharBtn = btnRow.createEl('button', {
				cls: 'mod-cta',
				text: '+ New character',
				attr: { type: 'button' },
			});
			addCharBtn.addEventListener('click', () => this.openCreateEntity('Character'));
			const addArcBtn = btnRow.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: '+ New arc',
				attr: { type: 'button' },
			});
			addArcBtn.addEventListener('click', () => this.openCreateEntity('Arc'));
			return;
		}

		const layout = this.container.createDiv('ff-wb-characters-layout');
		const sidebar = layout.createDiv('ff-wb-characters-sidebar');
		const detail = layout.createDiv('ff-wb-characters-detail');

		this.renderRoster(sidebar, unownedArcs);
		this.renderDetail(detail);

		if (this.shouldScrollToDefs) {
			this.shouldScrollToDefs = false;
			const defsEl = detail.querySelector('#ff-wb-arc-defs-section');
			if (defsEl instanceof HTMLElement) {
				requestAnimationFrame(() => defsEl.scrollIntoView({ behavior: 'smooth', block: 'start' }));
			}
		}
	}

	private renderRoster(sidebar: HTMLElement, unownedArcs: Arc[]): void {
		const controls = sidebar.createDiv('ff-wb-roster-controls');
		const search = controls.createEl('input', {
			cls: 'ff-wb-search-input',
			attr: { type: 'search', placeholder: 'Search characters or arcs…' },
		});
		search.value = this.searchQuery;
		search.addEventListener('input', () => {
			this.searchQuery = search.value;
			this.renderRosterList(listWrap, unownedArcs);
		});

		const filterRow = controls.createDiv('ff-wb-roster-filter-row');
		filterRow.createSpan({
			cls: 'ff-pg-badge',
			text: `${this.characters.length} ${plural(this.characters.length, 'character')}`,
		});

		const filterBtns = filterRow.createDiv('ff-pg-arc-defs-filters');
		for (const [id, label] of [
			['all', 'All'],
			['questions', '[?]'],
		] as const) {
			const btn = filterBtns.createEl('button', {
				cls: `ff-pg-pill-btn${this.rosterFilter === id ? ' is-active' : ''}`,
				text: label,
				attr: { type: 'button' },
			});
			btn.addEventListener('click', () => {
				this.rosterFilter = id;
				this.renderContent();
			});
		}

		const listWrap = sidebar.createDiv('ff-wb-roster-list');
		this.renderRosterList(listWrap, unownedArcs);
	}

	private renderRosterList(listWrap: HTMLElement, unownedArcs: Arc[]): void {
		listWrap.empty();
		const query = this.searchQuery.trim().toLowerCase();

		const filteredChars = this.characters.filter(ch => {
			const owned = findCharacterOwnedArcs(ch, this.arcs);
			const hasQ = Boolean(ch.openQuestions)
				|| (ch.approvedFacts?.includes('[?]') ?? false)
				|| Object.values(ch.arcRoles).some(v => (v as string).includes('[?]'))
				|| owned.some(arcHasOpenQuestions);
			if (this.rosterFilter === 'questions' && !hasQ) return false;
			if (query) {
				const hay = [
					ch.name,
					ch.approvedFacts ?? '',
					ch.openQuestions ?? '',
					...owned.map(a => a.name),
				].join(' ').toLowerCase();
				if (!hay.includes(query)) return false;
			}
			return true;
		});

		for (const ch of filteredChars) {
			const owned = findCharacterOwnedArcs(ch, this.arcs);
			const isSelected = this.selection?.kind === 'character' && this.selection.filePath === ch.filePath;
			const item = listWrap.createDiv({
				cls: `ff-wb-roster-item${isSelected ? ' is-active' : ''}`,
			});

			const top = item.createDiv('ff-wb-roster-item-top');
			top.createSpan({ cls: 'ff-wb-roster-name', text: ch.name });
			const hasQ = Boolean(ch.openQuestions) || owned.some(arcHasOpenQuestions);
			if (hasQ) {
				top.createSpan({ cls: 'ff-pg-q-badge', text: '[?]' });
			}

			if (owned.length > 0 || ch.sourceConfidence) {
				const meta = item.createDiv('ff-wb-roster-item-meta');
				if (ch.sourceConfidence) {
					meta.createSpan({
						cls: `ff-pg-status-pill is-${ch.sourceConfidence}`,
						text: ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence],
					});
				}
				for (const arc of owned) {
					const chip = meta.createSpan({ cls: 'ff-wb-arc-chip' });
					const dot = chip.createSpan({ cls: 'ff-pg-col-dot' });
					dot.style.background = arc.color;
					chip.createSpan({ text: arc.name });
				}
			}

			item.addEventListener('click', () => {
				this.selection = { kind: 'character', filePath: ch.filePath };
				this.renderContent();
			});
		}

		const filteredUnowned = unownedArcs.filter(arc => {
			if (this.rosterFilter === 'questions' && !arcHasOpenQuestions(arc)) return false;
			if (query) {
				const hay = `${arc.name} ${arc.owner ?? ''}`.toLowerCase();
				if (!hay.includes(query)) return false;
			}
			return true;
		});

		if (filteredUnowned.length > 0) {
			listWrap.createDiv({
				cls: 'ff-wb-roster-section-title',
				text: 'Unassigned arcs',
			});
			for (const arc of filteredUnowned) {
				const isSelected = this.selection?.kind === 'arc' && this.selection.arcId === arc.id;
				const item = listWrap.createDiv({
					cls: `ff-wb-roster-item${isSelected ? ' is-active' : ''}`,
				});
				const top = item.createDiv('ff-wb-roster-item-top');
				const nameRow = top.createDiv('ff-wb-roster-arc-title');
				const dot = nameRow.createSpan({ cls: 'ff-pg-col-dot' });
				dot.style.background = arc.color;
				nameRow.createSpan({ cls: 'ff-wb-roster-name', text: arc.name });
				if (arcHasOpenQuestions(arc)) {
					top.createSpan({ cls: 'ff-pg-q-badge', text: '[?]' });
				}
				item.createDiv({
					cls: 'ff-wb-roster-item-sub',
					text: arc.owner ? `owner: ${arc.owner}` : 'no owner',
				});
				item.addEventListener('click', () => {
					this.selection = { kind: 'arc', arcId: arc.id };
					this.renderContent();
				});
			}
		}

		if (filteredChars.length === 0 && filteredUnowned.length === 0) {
			listWrap.createDiv({
				cls: 'ff-pg-arc-defs-empty',
				text: 'No results match the filter.',
			});
		}
	}

	private renderDetail(detail: HTMLElement): void {
		if (!this.selection) {
			detail.createDiv({
				cls: 'ff-pg-empty-panel',
				text: 'Select a character or arc from the list on the left.',
			});
			return;
		}

		const sel = this.selection;
		if (sel.kind === 'arc') {
			const arc = this.arcs.find(a => a.id === sel.arcId);
			if (!arc) return;
			const head = detail.createDiv('ff-wb-detail-header');
			const titleSide = head.createDiv('ff-wb-detail-title-group');
			const dot = titleSide.createSpan({ cls: 'ff-pg-col-dot ff-wb-dot-lg' });
			dot.style.background = arc.color;
			const titleText = titleSide.createDiv();
			titleText.createEl('h2', { cls: 'ff-wb-detail-title', text: arc.name });
			titleText.createDiv({
				cls: 'ff-wb-detail-subtitle',
				text: arc.owner
					? `Owner “${arc.owner}” does not have a Character file yet`
					: 'Arc without an assigned character (owner field)',
			});

			const actions = head.createDiv('ff-wb-detail-actions');
			if (arc.filePath) {
				const openArcBtn = actions.createEl('button', {
					cls: 'ff-pg-action-btn',
					text: 'Open arc file',
					attr: { type: 'button' },
				});
				openArcBtn.addEventListener('click', () => {
					void this.plugin.app.workspace.openLinkText(arc.filePath, '', false);
				});
			}
			const gridBtn = actions.createEl('button', {
				cls: 'ff-pg-action-btn mod-cta',
				attr: { type: 'button', title: 'Show this arc’s table in PlotGrid → Arcs' },
			});
			setIcon(gridBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'trending-up');
			gridBtn.createSpan({ text: 'Show table in Arcs' });
			gridBtn.addEventListener('click', () => {
				void this.plugin.openPlotGridArc(arc.id);
			});

			this.renderArcDetailsBlock(detail, arc, false);
			return;
		}

		const ch = this.characters.find(c => c.filePath === sel.filePath);
		if (!ch) return;

		const head = detail.createDiv('ff-wb-detail-header');
		const titleSide = head.createDiv('ff-wb-detail-title-group');
		titleSide.createEl('h2', { cls: 'ff-wb-detail-title', text: ch.name });
		if (ch.sourceConfidence) {
			titleSide.createSpan({
				cls: `ff-pg-status-pill is-${ch.sourceConfidence}`,
				text: ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence],
			});
		}

		const actions = head.createDiv('ff-wb-detail-actions');
		const openCharBtn = actions.createEl('button', {
			cls: 'ff-pg-action-btn',
			text: 'Open character file',
			attr: { type: 'button' },
		});
		openCharBtn.addEventListener('click', () => {
			void this.plugin.app.workspace.openLinkText(ch.filePath, '', false);
		});

		// Section 1: Character profile & attributes
		const profileSection = detail.createDiv('ff-wb-section');
		profileSection.createDiv({ cls: 'ff-wb-section-title', text: 'Character profile & arc roles' });
		const fields: EditableFieldSpec[] = [
			{ label: 'Name', fmKey: 'name', value: ch.name },
			{
				label: 'Source confidence',
				fmKey: 'source_confidence',
				value: ch.sourceConfidence ? ENTRY_CONFIDENCE_LABELS[ch.sourceConfidence] : undefined,
				hint: 'Approved | Partial | Proposed | Open',
			},
			{ label: 'Approved facts', fmKey: 'approved_facts', value: ch.approvedFacts, type: 'textarea' },
			{ label: 'Open questions [?]', fmKey: 'open_questions', value: ch.openQuestions, type: 'textarea' },
		];
		for (const [roleKey, roleText] of Object.entries(ch.arcRoles)) {
			fields.push({ label: roleKey, fmKey: roleKey, value: roleText as string, type: 'textarea' });
		}
		for (const arc of this.arcs) {
			const hasRole = Object.keys(ch.arcRoles).some(k => k.toLowerCase().includes(arc.id.toLowerCase()));
			if (!hasRole) {
				const suggestedKey = `arc_role_${arc.id}`;
				fields.push({ label: suggestedKey, fmKey: suggestedKey, value: '', type: 'textarea' });
			}
		}
		renderEditableFieldBox(
			profileSection,
			ch.filePath,
			fields,
			{ onSaveField: (path, key, val, type) => this.handleSaveField(path, key, val, type) },
			{ className: 'is-attributes' },
		);

		// Sekcja 2: Powiązany łuk — fundamenty, definicje i aspekty
		const ownedArcs = findCharacterOwnedArcs(ch, this.arcs);
		const arcSection = detail.createDiv({
			cls: 'ff-wb-section',
			attr: { id: 'ff-wb-arc-defs-section' },
		});

		if (ownedArcs.length === 0) {
			arcSection.createDiv({ cls: 'ff-wb-section-title', text: 'Character arc — foundations, definitions & aspects' });
			const emptyArcBox = arcSection.createDiv('ff-wb-empty-arc-box');
			emptyArcBox.createDiv({
				cls: 'ff-pg-arc-defs-empty',
				text: `Character “${ch.name}” does not have an assigned arc yet (owner field in a Class: Arc file).`,
			});
			const emptyActions = emptyArcBox.createDiv('ff-wb-empty-actions');
			const createArcBtn = emptyActions.createEl('button', {
				cls: 'ff-pg-action-btn mod-cta',
				text: '+ Create arc for character',
				attr: { type: 'button' },
			});
			createArcBtn.addEventListener('click', () => this.openCreateEntity('Arc', ch.name));
			const goPlotGridBtn = emptyActions.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Open PlotGrid → Arcs',
				attr: { type: 'button' },
			});
			goPlotGridBtn.addEventListener('click', () => void this.plugin.openPlotGridArc());
			return;
		}

		const pickedArcId = this.selectedArcByCharacter.get(ch.filePath);
		const activeArc = ownedArcs.find(a => a.id === pickedArcId) ?? ownedArcs[0]!;
		this.selectedArcByCharacter.set(ch.filePath, activeArc.id);

		if (ownedArcs.length > 1) {
			const switcher = arcSection.createDiv('ff-wb-arc-switcher');
			for (const arc of ownedArcs) {
				const btn = switcher.createEl('button', {
					cls: `ff-pg-pill-btn${arc.id === activeArc.id ? ' is-active' : ''}`,
					text: arc.name,
					attr: { type: 'button' },
				});
				btn.addEventListener('click', () => {
					this.selectedArcByCharacter.set(ch.filePath, arc.id);
					this.renderContent();
				});
			}
		}

		this.renderArcDetailsBlock(arcSection, activeArc, true);
	}

	private renderArcDetailsBlock(parent: HTMLElement, arc: Arc, showHeader: boolean): void {
		if (showHeader) {
			const subBar = parent.createDiv('ff-wb-arc-subbar');
			const left = subBar.createDiv('ff-wb-arc-subbar-left');
			const dot = left.createSpan({ cls: 'ff-pg-col-dot' });
			dot.style.background = arc.color;
			left.createSpan({ cls: 'ff-wb-section-title', text: `Arc: ${arc.name}` });

			const right = subBar.createDiv('ff-wb-detail-actions');
			if (arc.filePath) {
				const openBtn = right.createEl('button', {
					cls: 'ff-pg-action-btn',
					text: 'Open arc file',
					attr: { type: 'button' },
				});
				openBtn.addEventListener('click', () => {
					void this.plugin.app.workspace.openLinkText(arc.filePath, '', false);
				});
			}
			const gridBtn = right.createEl('button', {
				cls: 'ff-pg-action-btn',
				attr: { type: 'button', title: 'Go to this arc’s table in PlotGrid → Arcs' },
			});
			setIcon(gridBtn.createSpan({ cls: 'ff-pg-inline-action-icon' }), 'trending-up');
			gridBtn.createSpan({ text: 'Show table in Arcs' });
			gridBtn.addEventListener('click', () => {
				void this.plugin.openPlotGridArc(arc.id);
			});
		}

		// Arc foundations (8 editable cards)
		const foundationWrap = parent.createDiv('ff-wb-subsection');
		foundationWrap.createDiv({ cls: 'ff-wb-subsection-label', text: 'Arc foundations' });
		renderArcFoundationCards(
			foundationWrap,
			arc,
			(path, key, val, type) => this.handleSaveField(path, key, val, type),
		);

		// Definitions & aspects
		const defSection = parent.createDiv({
			cls: 'ff-pg-arc-defs-section ff-wb-defs-section',
			attr: showHeader ? {} : { id: 'ff-wb-arc-defs-section' },
		});
		const head = defSection.createDiv('ff-pg-arc-defs-head');
		head.createSpan({ cls: 'ff-pg-arc-defs-title', text: 'Definitions & aspects' });

		const filters = head.createDiv('ff-pg-arc-defs-filters');
		for (const [id, label] of [
			['all', 'All'],
			['questions', 'Notes / [?]'],
			['uncertain', 'Uncertain'],
		] as const) {
			const fBtn = filters.createEl('button', {
				cls: `ff-pg-pill-btn${this.defsFilter === id ? ' is-active' : ''}`,
				text: label,
				attr: { type: 'button' },
			});
			fBtn.addEventListener('click', () => {
				this.defsFilter = id;
				this.renderContent();
			});
		}

		const addBtn = head.createEl('button', {
			cls: 'ff-pg-action-btn ff-pg-arc-add-def-btn',
			text: '+ Add definition',
			attr: { type: 'button' },
		});
		addBtn.addEventListener('click', () => this.openArcDefinitionModal(arc));

		const list = defSection.createDiv('ff-pg-arc-defs-list');
		const allAspects = collectArcAspectNames(arc);
		const subSet = new Set(arc.subcolumnNames);
		const hiddenSet = new Set(arc.hiddenSubcolumns ?? []);

		const visibleAspects = allAspects.filter(sub => {
			const meta = arc.definitionMeta?.[sub];
			const status = meta?.status ?? arc.definitionStatus?.[sub];
			const note = meta?.notes ?? arc.notes?.[sub];
			const text = arc.definitions?.[sub] ?? resolveArcFoundationValue(arc, sub)?.value ?? '';
			if (this.defsFilter === 'questions') {
				return Boolean(note) || text.includes('[?]');
			}
			if (this.defsFilter === 'uncertain') {
				return !status || statusClassSlug(status) !== 'approved';
			}
			return true;
		});

		if (visibleAspects.length === 0) {
			list.createDiv({
				cls: 'ff-pg-arc-defs-empty',
				text: allAspects.length === 0
					? 'No definitions yet. Use “+ Add definition” to define a custom arc aspect.'
					: 'No definitions match the selected filter.',
			});
		}

		for (const sub of visibleAspects) {
			const row = list.createDiv('ff-pg-arc-defs-row');
			const info = row.createDiv('ff-pg-arc-defs-info');
			info.createSpan({ cls: 'ff-pg-arc-defs-name', text: sub });

			if (!subSet.has(sub)) {
				info.createSpan({
					cls: 'ff-pg-arc-defs-badge',
					text: hiddenSet.has(sub) ? 'hidden' : 'definition only',
				});
			}

			const meta = arc.definitionMeta?.[sub];
			const status = meta?.status ?? arc.definitionStatus?.[sub];
			if (status) {
				info.createSpan({
					cls: `ff-pg-arc-defs-stan is-${statusClassSlug(status)}`,
					text: status,
				});
			}

			const directText = arc.definitions?.[sub] ?? '';
			const foundation = !directText ? resolveArcFoundationValue(arc, sub) : null;
			const displayText = directText || foundation?.value || '';
			if (foundation) {
				info.createSpan({
					cls: 'ff-pg-arc-defs-badge',
					text: `foundation: ${foundation.key}`,
				});
			}
			info.createSpan({
				cls: `ff-pg-arc-defs-text${displayText ? '' : ' is-empty'}`,
				text: displayText || 'No definitions',
			});

			const note = meta?.notes ?? arc.notes?.[sub];
			if (note) info.createSpan({ cls: 'ff-pg-arc-defs-note', text: note });
			if (arc.mirror?.[sub]) {
				info.createSpan({ cls: 'ff-pg-arc-defs-mirror', text: `Mirror: ${arc.mirror[sub]}` });
			}

			const edit = row.createEl('button', {
				cls: 'ff-pg-action-btn',
				text: 'Edit',
				attr: { type: 'button', 'aria-label': `Edit definition ${sub}` },
			});
			edit.addEventListener('click', (event) => {
				event.stopPropagation();
				this.openArcDefinitionModal(arc, sub);
			});
		}
	}

	private async handleSaveField(
		filePath: string,
		key: string,
		rawValue: string,
		type: EditableFieldType,
	): Promise<void> {
		const saved = await saveFrontmatterField(this.plugin.app, filePath, key, rawValue, type);
		if (!saved) return;
		this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
		await this.reload();
	}

	private openArcDefinitionModal(arc: Arc, sub?: string): void {
		if (!arc.filePath) {
			new Notice('Arc file not found.');
			return;
		}
		const isCreate = !sub;
		const meta = sub ? arc.definitionMeta?.[sub] : undefined;
		const existingNames = collectArcAspectNames(arc);

		new ArcDefinitionModal(this.plugin.app, {
			arcName: arc.name,
			mode: isCreate ? 'create' : 'edit',
			sub: sub ?? '',
			text: sub ? (arc.definitions?.[sub] ?? '') : '',
			status: sub ? (meta?.status ?? arc.definitionStatus?.[sub] ?? '') : '',
			notes: sub ? (meta?.notes ?? arc.notes?.[sub] ?? '') : '',
			mirror: sub ? (arc.mirror?.[sub] ?? '') : '',
			isSubcolumn: sub ? arc.subcolumnNames.includes(sub) : true,
			existingNames,
			onSubmit: async (payload) => {
				await this.arcDefinitionWriter.setDefinition(arc.filePath, payload.name, {
					text: payload.text,
					status: payload.status,
					notes: payload.notes,
					mirror: payload.mirror,
					addAsSubcolumn: payload.addAsSubcolumn,
				});
				this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
				await this.reload();
				new Notice(isCreate
					? `Added definition “${payload.name}”.`
					: `Saved definition “${payload.name}”.`);
			},
			onDelete: !isCreate && sub
				? async () => {
					await this.arcDefinitionWriter.removeDefinition(arc.filePath, sub);
					this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
					await this.reload();
					new Notice(`Removed definition “${sub}”.`);
				}
				: undefined,
		}).open();
	}

	private openCreateEntity(className: 'Character' | 'Arc', defaultOwner?: string): void {
		const project = this.plugin.projectManager.getActiveProject();
		if (!project) return;
		const spec = getEntitySpec(className);
		if (!spec) return;

		const fields = spec.fields.map(f => {
			if (className === 'Arc' && defaultOwner && f.key === 'owner') {
				return { ...f, default: defaultOwner };
			}
			return { ...f };
		});

		const bookFile = this.plugin.bookConfigService.getBookFile(project.filePath);
		const config = bookFile ? this.plugin.bookConfigService.getConfigFromCache(bookFile) : null;
		const folder = config?.folders?.[spec.role] || `${project.rootFolder}/${spec.fallbackFolder}`;

		new CreateEntityModal(this.plugin.app, {
			className,
			fields,
			prepare: async () => { await this.plugin.bookService.ensureFolder(folder); },
			buildFilePath: (values) => {
				const raw = values[spec.nameKey] || `New ${className}`;
				const name = raw.replace(/[\\/:*?"<>|]/g, '-').trim() || `New ${className}`;
				return `${folder}/${name}.md`;
			},
			onCreated: (path) => {
				if (className === 'Character') {
					this.selection = { kind: 'character', filePath: path };
				}
				this.plugin.app.workspace.trigger(FEATHER_FLAME_EVENT_DATA_CHANGED as any);
				void this.reload();
			},
		}).open();
	}

	private renderSetupNotice(message: string): void {
		const box = this.container.createDiv('feather-flame-placeholder');
		setIcon(box.createDiv({ cls: 'feather-flame-placeholder-icon' }), 'users');
		box.createEl('h2', { cls: 'feather-flame-placeholder-title', text: 'Worldbuilding — Characters' });
		box.createEl('p', { cls: 'feather-flame-placeholder-subtitle', text: message });

		const btn = box.createEl('button', {
			cls: 'mod-cta',
			text: 'Go to book settings',
			attr: { type: 'button' },
		});
		btn.addEventListener('click', () => {
			(this.plugin.app as any).setting?.open?.();
			(this.plugin.app as any).setting?.openTabById?.(this.plugin.manifest.id);
		});
	}
}
