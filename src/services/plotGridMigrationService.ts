/**
 * Serwis wykonujący migrację „Napraw strukturę" w vaulcie Obsidiana:
 * zbiera plan, tworzy kopię zapasową w `.feather-flame/backups/<data>/`,
 * przenosi wpisy do sekcji beatu, usuwa stare klucze FM i aktualizuje kolumny.
 */
import { App, TFile } from 'obsidian';
import type FeatherFlamePlugin from '../main';
import type { Arc } from '../models/Arc';
import type { Beat } from '../models/Beat';
import type { Mechanic } from '../models/Mechanic';
import type { PlotGridFieldMapping } from '../models/PlotGridMapping';
import type { Subplot } from '../models/Subplot';
import {
	applyBeatMigrationToContent,
	buildPlotGridMigrationPlan,
	type MigrationBeatInput,
	type MigrationOwnerInput,
	type PlotGridMigrationPlan,
} from './plotGridMigrationLogic';
import { invalidateBeatSectionCache } from './PlotGridReader';
import { PlotGridWriter } from './plotGridWriter';
import { secretEventKeys } from './secretMatchingLogic';

export interface PlotGridMigrationReport {
	migratedBeats: number;
	migratedEntries: number;
	updatedColumns: number;
	removedOrphanStatuses: number;
	backupsCreated: number;
	unrecognizedKeysCount: number;
}

export class PlotGridMigrationService {
	constructor(
		private readonly app: App,
		private readonly plugin: FeatherFlamePlugin,
	) {}

	async preparePlan(params: {
		arcs: Arc[];
		subplots: Subplot[];
		mechanics: Mechanic[];
		beats: Beat[];
		fieldMappings: PlotGridFieldMapping[];
	}): Promise<PlotGridMigrationPlan> {
		const owners: MigrationOwnerInput[] = [];
		const pushOwner = (
			kind: 'arc' | 'subplot' | 'mechanic',
			col: { filePath: string; id: string; nazwa: string },
		): void => {
			if (!col.filePath) return;
			const file = this.app.vault.getAbstractFileByPath(col.filePath);
			if (!(file instanceof TFile)) return;
			const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
			owners.push({
				filePath: col.filePath,
				kind,
				id: col.id,
				label: col.nazwa,
				rawPodkolumny: fm['podkolumny'] ?? fm['subcolumns'],
				rawHidden: fm['hidden_subcolumns'],
			});
		};

		for (const arc of params.arcs) pushOwner('arc', arc);
		for (const sub of params.subplots) pushOwner('subplot', sub);
		for (const mech of params.mechanics) pushOwner('mechanic', mech);

		const beatInputs: MigrationBeatInput[] = [];
		for (const beat of params.beats) {
			const file = this.app.vault.getAbstractFileByPath(beat.filePath);
			if (!(file instanceof TFile)) continue;
			const fm = (this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) as Record<string, unknown>;
			const content = await this.app.vault.read(file);
			beatInputs.push({
				filePath: beat.filePath,
				name: beat.name,
				fm,
				content,
			});
		}

		return buildPlotGridMigrationPlan({
			owners,
			beats: beatInputs,
			fieldMappings: params.fieldMappings,
		});
	}

	async executePlan(
		plan: PlotGridMigrationPlan,
		bookFile?: TFile | null,
		currentMappings: PlotGridFieldMapping[] = [],
	): Promise<PlotGridMigrationReport> {
		const writer = new PlotGridWriter(this.app, this.plugin);
		const filesToBackup: TFile[] = [];

		for (const owner of plan.ownerUpdates) {
			const f = this.app.vault.getAbstractFileByPath(owner.filePath);
			if (f instanceof TFile) filesToBackup.push(f);
		}
		for (const bp of plan.beatPlans) {
			const f = this.app.vault.getAbstractFileByPath(bp.filePath);
			if (f instanceof TFile) filesToBackup.push(f);
		}
		if (bookFile && plan.mappedCellPolesToDrop.length > 0) {
			filesToBackup.push(bookFile);
		}

		const backupsCreated = await writer.backup(filesToBackup);

		// 1. Zaktualizuj pliki właścicieli kolumn (`slug | Nazwa` + slugi w `hidden_subcolumns`)
		for (const owner of plan.ownerUpdates) {
			const file = this.app.vault.getAbstractFileByPath(owner.filePath);
			if (!(file instanceof TFile)) continue;
			await this.app.fileManager.processFrontMatter(file, fm => {
				if (owner.podkolumnyStrings.length > 0) {
					fm['podkolumny'] = owner.podkolumnyStrings;
				}
				if (owner.hiddenSlugs.length > 0) {
					fm['hidden_subcolumns'] = owner.hiddenSlugs;
				} else {
					delete fm['hidden_subcolumns'];
				}
			});
		}

		// 2. Przenieś wpisy beatów do sekcji w treści i wyczyść stare klucze FM
		for (const bp of plan.beatPlans) {
			const file = this.app.vault.getAbstractFileByPath(bp.filePath);
			if (!(file instanceof TFile)) continue;

			if (bp.sectionsToWrite.length > 0) {
				await writer.modifyBeatContent(file, content => applyBeatMigrationToContent(content, bp));
			}

			await this.app.fileManager.processFrontMatter(file, fm => {
				for (const key of bp.fmKeysToDelete) {
					delete fm[key];
				}
				for (const [kind, ids] of Object.entries(bp.secretAdditions)) {
					if (!ids || ids.length === 0) continue;
					const { primary } = secretEventKeys(kind as 'zasiew' | 'czesciowo' | 'pelne' | 'podwazenie');
					const existing = Array.isArray(fm[primary])
						? fm[primary].map(String)
						: (typeof fm[primary] === 'string' && fm[primary].trim() ? [fm[primary].trim()] : []);
					const merged = [...existing];
					for (const id of ids) {
						if (!merged.includes(id)) merged.push(id);
					}
					fm[primary] = merged;
				}
			});
			invalidateBeatSectionCache(bp.filePath);
		}

		// 3. Usuń zaimportowane mapowania `typ: 'cell'` / `'secret'` z pliku książki (zostają `attribute` i `ignore`)
		if (bookFile && plan.mappedCellPolesToDrop.length > 0) {
			const dropped = new Set(plan.mappedCellPolesToDrop.map(p => p.toLowerCase()));
			const remaining = currentMappings.filter(
				m => !(dropped.has(m.pole.toLowerCase()) && (m.typ === 'cell' || m.typ === 'secret')),
			);
			await this.plugin.bookConfigService.patchConfig(bookFile, { fieldMappings: remaining });
		}

		return {
			migratedBeats: plan.beatPlans.length,
			migratedEntries: plan.summary.totalEntries,
			updatedColumns: plan.ownerUpdates.length,
			removedOrphanStatuses: plan.orphanedStatusKeysCount,
			backupsCreated,
			unrecognizedKeysCount: plan.unrecognizedKeys.length,
		};
	}
}
