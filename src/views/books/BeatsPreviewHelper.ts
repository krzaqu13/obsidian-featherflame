import { ALL_LIBRARY_ITEMS } from '../../models/StoryBeatsPresets';
import { isCustomBeatPresetId, normalizeBeatPresetId } from '../../services/bookSetupLogic';
import type { SavedBeatModel } from '../../settings';

export function renderBeatsPreview(
	container: HTMLElement,
	presetId: string,
	savedCustomModels: SavedBeatModel[] = [],
): void {
	container.empty();
	container.addClass('feather-flame-beats-preview-wrapper');

	const normalizedId = normalizeBeatPresetId(presetId);
	let beats = ALL_LIBRARY_ITEMS.find(item => item.id === normalizedId)?.beats;
	let modelName = ALL_LIBRARY_ITEMS.find(item => item.id === normalizedId)?.name;

	if (!beats && normalizedId.startsWith('custom_model_')) {
		const custom = savedCustomModels.find(m => m.id === normalizedId);
		if (custom) {
			beats = custom.beats;
			modelName = `${custom.name} (Własny)`;
		}
	}

	if (!beats || !beats.length) {
		container.createEl('div', {
			cls: 'feather-flame-empty-state',
			text: isCustomBeatPresetId(normalizedId)
				? 'Opcja Custom nie ma przypisanych domyślnych plików beatów — użytkownik tworzy własne.'
				: 'Brak zdefiniowanych beatów w tym profilu.',
		});
		return;
	}

	const header = container.createDiv('feather-flame-beats-preview-header');
	header.createEl('span', {
		cls: 'feather-flame-beats-count-badge',
		text: `${modelName || presetId} (${beats.length} beatów)`,
	});

	const list = container.createDiv('feather-flame-beats-preview-list');

	beats.forEach((b, idx) => {
		const item = list.createDiv('feather-flame-beat-preview-item');

		const meta = item.createDiv('feather-flame-beat-preview-meta');
		meta.createSpan({ cls: 'feather-flame-beat-order-badge', text: `#${idx + 1}` });
		meta.createSpan({ cls: 'feather-flame-beat-act-badge', text: `Akt ${b.act}` });

		const content = item.createDiv('feather-flame-beat-preview-content');
		content.createEl('strong', { text: b.name, cls: 'feather-flame-beat-name' });
		if (b.purpose) {
			content.createEl('p', { text: b.purpose, cls: 'feather-flame-beat-purpose' });
		}
	});
}
