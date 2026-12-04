import type FeatherFlamePlugin from '../main';

export class FeatherFlameLayout {
	public topbarEl: HTMLElement;
	public mainEl: HTMLElement;

	constructor(
		private readonly plugin: FeatherFlamePlugin,
		rootEl: HTMLElement,
	) {
		const panelEl = rootEl.createDiv('feather-flame-panel');
		this.topbarEl = panelEl.createDiv('feather-flame-topbar');
		this.mainEl = panelEl.createDiv('feather-flame-main');
	}
}
