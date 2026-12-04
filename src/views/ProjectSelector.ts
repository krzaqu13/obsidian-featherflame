import { setIcon, Menu } from 'obsidian';
import type FeatherFlamePlugin from '../main';

/**
 * Renderuje header inner sidebara z selektorem projektu.
 * Klik → Menu z listą książek (jako widoków projektów), separatorem,
 * "Nowa książka w ustawieniach" i "Zarządzaj projektami".
 */
export function renderProjectSelector(
	container: HTMLElement,
	plugin: FeatherFlamePlugin,
	onProjectChanged: () => void,
): HTMLElement {
	const wrapper = container.createDiv('feather-flame-project-selector');

	const render = () => {
		wrapper.empty();

		const active = plugin.projectManager.getActiveProject();

		// Ikona projektu
		const iconEl = wrapper.createDiv({ cls: 'feather-flame-project-selector-icon' });
		if (active?.icon && !active.icon.includes('-')) {
			// Emoji
			iconEl.setText(active.icon);
		} else {
			setIcon(iconEl, active?.icon ?? 'book-open');
		}

		// Tekst: tytuł + subtitle "Projekt"
		const textEl = wrapper.createDiv({ cls: 'feather-flame-project-selector-text' });
		textEl.createDiv({
			cls:  'feather-flame-project-selector-title',
			text: active?.title ?? 'Brak projektu',
		});
		textEl.createDiv({
			cls:  'feather-flame-project-selector-subtitle',
			text: 'Projekt',
		});

		// Strzałka
		const chevron = wrapper.createSpan({ cls: 'feather-flame-project-selector-chevron' });
		setIcon(chevron, 'chevron-down');

		// Ustawienia wtyczki
		const settingsBtn = wrapper.createDiv({
			cls: 'feather-flame-settings-btn',
			attr: { 'aria-label': 'Ustawienia wtyczki' },
		});
		setIcon(settingsBtn, 'settings');
		settingsBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			(plugin.app as any).setting?.open();
			(plugin.app as any).setting?.openTabById?.('featherflame');
		});

		// Klik → Menu
		wrapper.addEventListener('click', (e) => {
			const menu = new Menu();

			const projects = plugin.projectManager.getProjects();

			if (projects.length === 0) {
				menu.addItem(item => item
					.setTitle('Brak projektów')
					.setDisabled(true)
				);
			} else {
				for (const project of projects) {
					const isActive = project.id === plugin.projectManager.getActiveProject()?.id;
					menu.addItem(item => {
						item.setTitle(project.title);
						if (project.icon) {
							if (!project.icon.includes('-')) {
								item.setIcon('book-open'); // fallback — emoji w tytule
								item.setTitle(`${project.icon}  ${project.title}`);
							} else {
								item.setIcon(project.icon);
							}
						} else {
							item.setIcon('book-open');
						}
						if (isActive) item.setChecked(true);
						item.onClick(() => {
							plugin.projectManager.setActiveProject(project.id);
							render();
							onProjectChanged();
						});
					});
				}
			}

			menu.addSeparator();

			menu.addItem(item => item
				.setTitle('Nowa książka w ustawieniach')
				.setIcon('plus')
				.onClick(() => {
					(plugin.app as any).setting?.open();
					(plugin.app as any).setting?.openTabById?.(plugin.manifest.id);
				})
			);

			menu.addItem(item => item
				.setTitle('Zarządzaj projektami')
				.setIcon('settings')
				.onClick(() => {
					// Otwiera zakładkę FeatherFlame w ustawieniach Obsidiana
					(plugin.app as any).setting?.open();
					(plugin.app as any).setting?.openTabById('featherflame');
				})
			);

			menu.showAtMouseEvent(e);
		});
	};

	render();
	return wrapper;
}
