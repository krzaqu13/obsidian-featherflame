import { setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { WritingBoard } from './WritingBoard';
import { TimelineView } from './TimelineView';
import { ManuscriptView } from './ManuscriptView';
import { StoryGraphView } from './StoryGraphView';
import { createButton } from '../../ui/button';

export class WritingArea {
	private plugin: FeatherFlamePlugin;
	private onStateChange?: () => void;
	activeTimeline: TimelineView | null = null;
	activeManuscript: ManuscriptView | null = null;
	activeStoryGraph: StoryGraphView | null = null;

	constructor(plugin: FeatherFlamePlugin, onStateChange?: () => void) {
		this.plugin = plugin;
		this.onStateChange = onStateChange;
	}

	destroy(): void {
		if (this.activeManuscript) {
			this.activeManuscript.destroy();
			this.activeManuscript = null;
		}
		if (this.activeStoryGraph) {
			this.activeStoryGraph.destroy();
			this.activeStoryGraph = null;
		}
	}

	renderMain(container: HTMLElement, tabId: string): void {
		if (this.activeManuscript) {
			this.activeManuscript.destroy();
			this.activeManuscript = null;
		}
		if (this.activeStoryGraph) {
			this.activeStoryGraph.destroy();
			this.activeStoryGraph = null;
		}
		container.empty();
		this.activeTimeline = null;

		if (tabId === 'story-graph') {
			this.activeStoryGraph = new StoryGraphView(this.plugin, container, () => {
				this.onStateChange?.();
			});
			this.activeStoryGraph.render();
			return;
		}

		if (tabId === 'board') {
			const board = new WritingBoard(this.plugin, container);
			board.render();
			return;
		}

		if (tabId === 'timeline') {
			this.activeTimeline = new TimelineView(this.plugin, container);
			this.activeTimeline.render();
			return;
		}

		if (tabId === 'manuscript') {
			this.activeManuscript = new ManuscriptView(this.plugin, container, () => {
				this.onStateChange?.();
			});
			this.activeManuscript.render();
			return;
		}

		this.renderPlaceholder(
			container,
			this.getTabIcon(tabId),
			this.getTabLabel(tabId),
			`The "${this.getTabLabel(tabId)}" tab is not implemented yet.`,
		);
	}

	buildManuscriptControls(rightEl: HTMLElement): void {
		this.activeManuscript?.buildTopbarControls(rightEl);
	}

	/**
	 * Builds the timeline controls in the given topbar container.
	 * Called by FeatherFlameMainView.renderTopbar() when the active tab is 'timeline'.
	 */
	buildTimelineControls(rightEl: HTMLElement): void {
		const tl = this.activeTimeline;
		if (!tl) return;

		// Swimlane toggle
		const swimBtn = createButton(rightEl, 'base', {
			cls: `feather-flame-topbar-mode-btn${tl.swimlaneMode ? ' is-active' : ''}`,
			attr: { 'aria-label': tl.swimlaneMode ? 'Linear view' : 'Swimlane view' },
		});
		setIcon(swimBtn.createSpan(), 'columns-2');
		swimBtn.createSpan({ text: 'Swimlane' });
		swimBtn.addEventListener('click', () => {
			tl.swimlaneMode = !tl.swimlaneMode;
			swimBtn.classList.toggle('is-active', tl.swimlaneMode);
			tl.rerender();
		});

		// Swimlane group-by (visible only when swimlane is enabled)
		if (tl.swimlaneMode) {
			rightEl.createDiv('feather-flame-topbar-separator');
			const groupWrap = rightEl.createDiv('feather-flame-topbar-group');
			groupWrap.createSpan({ cls: 'feather-flame-topbar-group-label', text: 'Lanes by:' });
			const groupSelect = groupWrap.createEl('select', { cls: 'feather-flame-topbar-select' });
			groupSelect.addEventListener('keydown', (e: KeyboardEvent) => e.stopPropagation());
			for (const [value, label] of [
				['pov', 'POV'],
				['character', 'Character'],
				['location', 'Location'],
				['tag', 'Tag'],
			] as const) {
				const opt = groupSelect.createEl('option', { text: label, value });
				if (value === tl.swimlaneGroupBy) opt.selected = true;
			}
			groupSelect.addEventListener('change', () => {
				tl.swimlaneGroupBy = groupSelect.value as typeof tl.swimlaneGroupBy;
				tl.rerender();
			});
		}

		rightEl.createDiv('feather-flame-topbar-separator');

		// Order
		const orderWrap = rightEl.createDiv('feather-flame-topbar-group');
		orderWrap.createSpan({ cls: 'feather-flame-topbar-group-label', text: 'Order:' });
		const orderSelect = orderWrap.createEl('select', { cls: 'feather-flame-topbar-select' });
		orderSelect.addEventListener('keydown', (e: KeyboardEvent) => e.stopPropagation());
		for (const [value, label] of [
			['reading', 'Reading'],
			['chronological', 'Chronological'],
		] as const) {
			const opt = orderSelect.createEl('option', { text: label, value });
			if (value === tl.timelineOrder) opt.selected = true;
		}
		orderSelect.addEventListener('change', () => {
			tl.timelineOrder = orderSelect.value as typeof tl.timelineOrder;
			tl.rerender();
		});

		rightEl.createDiv('feather-flame-topbar-separator');

		// Zoom out
		const zoomOut = createButton(rightEl, 'base', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: { 'aria-label': 'Zoom out' },
		});
		setIcon(zoomOut, 'minus');
		zoomOut.addEventListener('click', () => {
			tl.zoomLevel = Math.max(0.5, tl.zoomLevel - 0.25);
			zoomLabel.textContent = `${Math.round(tl.zoomLevel * 100)}%`;
			tl.rerender();
		});

		const zoomLabel = rightEl.createSpan({
			cls: 'feather-flame-topbar-zoom-label',
			text: `${Math.round(tl.zoomLevel * 100)}%`,
		});

		const zoomIn = createButton(rightEl, 'base', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: { 'aria-label': 'Zoom in' },
		});
		setIcon(zoomIn, 'plus');
		zoomIn.addEventListener('click', () => {
			tl.zoomLevel = Math.min(3, tl.zoomLevel + 0.25);
			zoomLabel.textContent = `${Math.round(tl.zoomLevel * 100)}%`;
			tl.rerender();
		});

		rightEl.createDiv('feather-flame-topbar-separator');

		// Refresh
		const refreshBtn = createButton(rightEl, 'base', {
			cls: 'feather-flame-topbar-icon-btn',
			attr: { 'aria-label': 'Refresh' },
		});
		setIcon(refreshBtn, 'refresh-cw');
		refreshBtn.addEventListener('click', () => tl.refresh());
	}

	private getTabLabel(tabId: string): string {
		const labels: Record<string, string> = {
			'story-graph': 'Story Graph',
			'chapter-list': 'Chapters',
			'board': 'Board',
			'timeline': 'Timeline',
			'manuscript': 'Manuscript',
		};
		return labels[tabId] ?? 'Writing';
	}

	private getTabIcon(tabId: string): string {
		const icons: Record<string, string> = {
			'story-graph': 'activity',
			'chapter-list': 'list',
			'board': 'columns-2',
			'timeline': 'clock',
			'manuscript': 'book-open',
		};
		return icons[tabId] ?? 'pen-line';
	}

	private renderPlaceholder(el: HTMLElement, icon: string, title: string, subtitle: string): void {
		const ph = el.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), icon);
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: title });
		ph.createEl('p', { cls: 'feather-flame-placeholder-subtitle', text: subtitle });
	}
}
