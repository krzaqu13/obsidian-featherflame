import { setIcon } from 'obsidian';
import type FeatherFlamePlugin from '../../main';
import { TABS_BY_AREA } from '../AreaRouter';
import { CharactersView } from './CharactersView';

export class WorldbuildingArea {
	private plugin: FeatherFlamePlugin;
	private onStateChange?: () => void;
	private charactersView: CharactersView | null = null;

	constructor(plugin: FeatherFlamePlugin, onStateChange?: () => void) {
		this.plugin = plugin;
		this.onStateChange = onStateChange;
	}

	destroy(): void {
		this.charactersView = null;
	}

	invalidate(): void {
		this.charactersView?.invalidate();
	}

	reload(): void {
		void this.charactersView?.reload();
	}

	renderMain(container: HTMLElement, tabId: string): void {
		if (tabId === 'characters') {
			if (!this.charactersView) {
				this.charactersView = new CharactersView(this.plugin, container, () => {
					this.onStateChange?.();
				});
			} else {
				this.charactersView.setContainer(container);
			}
			this.charactersView.render();
			return;
		}

		container.empty();
		const tab = TABS_BY_AREA.worldbuilding.find(t => t.id === tabId);
		const label = tab?.label ?? tabId;
		const icon = tab?.icon ?? 'globe-2';
		const ph = container.createDiv('feather-flame-placeholder');
		setIcon(ph.createDiv({ cls: 'feather-flame-placeholder-icon' }), icon);
		ph.createEl('h2', { cls: 'feather-flame-placeholder-title', text: label });
		ph.createEl('p', {
			cls: 'feather-flame-placeholder-subtitle',
			text: `Zakładka "${label}" do zaimplementowania.`,
		});
	}

	buildTopbarControls(rightEl: HTMLElement, tabId: string): void {
		if (tabId === 'characters') {
			this.charactersView?.buildTopbarControls(rightEl);
		}
	}
}
