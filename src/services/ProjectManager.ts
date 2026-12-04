import { TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type { FeatherFlameProject, ProjectsData } from '../models/Project';
import { createEmptyBookConfig, type BookFileConfig } from '../models/BookConfig';
import { pathBasename } from './bookSetupLogic';

/**
 * Widok zgodności na książki z vaultego — nie ma już własnych danych w localStorage.
 * `FeatherFlameProject` to jedynie rzutowanie pliku `Class: Book` na kształt,
 * którego oczekują istniejące widoki (rootFolder, title, profil struktury itd.).
 */
export class ProjectManager {
	constructor(private readonly plugin: FeatherFlamePlugin) {}

	private get books() {
		return this.plugin.bookConfigService;
	}

	private toProject(file: TFile): FeatherFlameProject {
		const service = this.books;
		const config = (service?.getConfigFromCache(file) ?? createEmptyBookConfig()) as BookFileConfig;
		return {
			id: file.path,
			title: config.title || pathBasename(file.path).replace(/\.md$/i, ''),
			filePath: file.path,
			rootFolder: service ? service.getBookRoot(config, file.path) : '',
			structureProfileId: config.beats_system,
			icon: config.icon,
			color: config.color,
			beatModelName: config.beatModelName,
			customBeats: config.customBeats,
			createdAt: file.stat.ctime,
		};
	}

	/**
	 * Jednorazowo przenosi dane ze starego magazynu projektów do plików książek,
	 * po czym usuwa `localStorage`. Wywoływane po pełnym załadowaniu workspace'u.
	 */
	async importLegacyOnce(): Promise<void> {
		let raw: string | null = null;
		try {
			raw = window.localStorage.getItem('feather-flame-projects');
		} catch {
			return;
		}
		if (!raw) return;

		try {
			const data = JSON.parse(raw) as ProjectsData;
			let activePath: string | null = null;
			for (const project of data.projects ?? []) {
				const file = this.books?.getBookFile(project.filePath)
					?? this.books?.getBookFiles().find(candidate => {
						const config = this.books!.getConfigFromCache(candidate);
						return !!config && this.books!.getBookRoot(config, candidate.path) === project.rootFolder;
					});
				if (!file) continue;

				const patch: Partial<BookFileConfig> = {};
				if (project.title) patch.title = project.title;
				if (project.icon) patch.icon = project.icon;
				if (project.color) patch.color = project.color;
				if (project.beatModelName) patch.beatModelName = project.beatModelName;
				if (project.customBeats?.length) patch.customBeats = project.customBeats;
				if (project.structureProfileId) patch.beats_system = project.structureProfileId;
				if (Object.keys(patch).length > 0) await this.books?.patchConfig(file, patch);
				if (project.id === data.activeProjectId) activePath = file.path;
			}
			if (activePath && !this.getActiveBookPath() && this.plugin.settings?.books) {
				this.plugin.settings.books.activeBookPath = activePath;
				await this.plugin.saveSettings();
			}
		} catch {
			// Uszkodzone stare dane nie blokują wtyczki.
		}

		try {
			window.localStorage.removeItem('feather-flame-projects');
		} catch {
			// Brak dostępu do localStorage — dane zostaną po prostu zignorowane.
		}
	}

	// ── Odczyt ──────────────────────────────────────────────────────────────

	getProjects(): FeatherFlameProject[] {
		return this.books?.getBookFiles().map(file => this.toProject(file)) ?? [];
	}

	getActiveBookPath(): string | null {
		return this.plugin.settings?.books?.activeBookPath ?? null;
	}

	getActiveProject(): FeatherFlameProject | null {
		const path = this.getActiveBookPath();
		if (!path) return null;
		const file = this.books?.getBookFile(path);
		return file ? this.toProject(file) : null;
	}

	// ── Zmiany ──────────────────────────────────────────────────────────────

	/** Aktywuje książkę po ścieżce pliku — odpowiednik dawnego setActiveProject(id). */
	setActiveProject(path: string): void {
		if (!this.books) return;
		void this.books.activateBookFile(path);
	}

	/** Adapter dla starszego kodu: tworzy plik książki zamiast wpisu w localStorage. */
	addProject(project: FeatherFlameProject): void {
		if (!project.rootFolder || !project.title || !this.books) return;
		const config = createEmptyBookConfig();
		config.title = project.title;
		config.icon = project.icon;
		config.color = project.color;
		config.beats_system = project.structureProfileId ?? 'blank';
		config.beatModelName = project.beatModelName;
		config.customBeats = project.customBeats;
		void this.books.createBookFile(project.rootFolder, project.title, config)
			.then(file => this.setActiveProject(file.path));
	}

	/** Zapisuje zmiany widoków bezpośrednio do frontmattera książki. */
	updateProject(path: string, patch: Partial<FeatherFlameProject>): void {
		const file = this.books?.getBookFile(path);
		if (!file) return;
		const next: Partial<BookFileConfig> = {};
		if (patch.title !== undefined) next.title = patch.title;
		if (patch.icon !== undefined) next.icon = patch.icon;
		if (patch.color !== undefined) next.color = patch.color;
		if (patch.beatModelName !== undefined) next.beatModelName = patch.beatModelName;
		if (patch.customBeats !== undefined) next.customBeats = patch.customBeats;
		if (patch.structureProfileId !== undefined) next.beats_system = patch.structureProfileId;
		if (Object.keys(next).length === 0) return;
		void this.books?.patchConfig(file, next);
	}

	/** Zdejmuje książkę — czyści wybór, ale nie usuwa pliku z vaultu. */
	deleteProject(path: string): void {
		if (this.getActiveBookPath() === path && this.plugin.settings?.books) {
			this.plugin.settings.books.activeBookPath = null;
			void this.plugin.saveSettings();
		}
	}
}
