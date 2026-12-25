// Zastępuje moduł `obsidian` w podglądzie w przeglądarce.
import { createElement, icons } from 'lucide';

export function setIcon(el: HTMLElement, name: string): void {
	const key = name.split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('');
	const node = (icons as Record<string, Parameters<typeof createElement>[0]>)[key];
	if (!node) return;
	const svg = createElement(node);
	svg.classList.add('svg-icon', `lucide-${name}`);
	el.replaceChildren(svg);
}
