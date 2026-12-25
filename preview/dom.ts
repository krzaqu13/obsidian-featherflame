// Pomocniki DOM, które w Obsidianie są wbudowane w HTMLElement.
type Info = string | { cls?: string | string[]; text?: string; attr?: Record<string, string> };

function make(parent: Node, tag: string, info?: Info): HTMLElement {
	const el = document.createElement(tag);
	const o = typeof info === 'string' ? { cls: info } : info ?? {};
	if (o.cls) el.className = Array.isArray(o.cls) ? o.cls.join(' ') : o.cls;
	if (o.text !== undefined) el.textContent = o.text;
	for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v);
	parent.appendChild(el);
	return el;
}

Object.assign(HTMLElement.prototype, {
	createEl(this: HTMLElement, tag: string, info?: Info) { return make(this, tag, info); },
	createDiv(this: HTMLElement, info?: Info) { return make(this, 'div', info); },
	createSpan(this: HTMLElement, info?: Info) { return make(this, 'span', info); },
	empty(this: HTMLElement) { this.replaceChildren(); },
	addClass(this: HTMLElement, ...cls: string[]) { this.classList.add(...cls); },
});
