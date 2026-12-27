import type { PlotGridState } from '../state/PlotGridState';
import { addResizableTableColumns } from '../components/ColumnResizer';
import { addCtrlWheelZoom } from './PlotGridMatrixView';
import { renderNotionTh } from '../components/NotionTableHeader';

export interface PlotGridScenesViewCallbacks {
	onSelectScene: (sceneFilePath: string) => void;
	onEditScene?: (sceneFilePath: string) => void;
}

export function renderPlotGridScenesView(
	container: HTMLElement,
	state: PlotGridState,
	callbacks: PlotGridScenesViewCallbacks,
): HTMLElement {
	const scrollWrap = container.createDiv('ff-pg-scroll-wrap');
	const table = scrollWrap.createEl('table', { cls: 'ff-pg-list-table' });
	addCtrlWheelZoom(scrollWrap, table, state);

	// THEAD
	const thead = table.createEl('thead');
	const trHead = thead.createEl('tr');
	renderNotionTh(trHead, { cls: 'ff-pg-th-num', label: '#', icon: 'hash' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-scene', label: 'Scene', icon: 'type' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-beat', label: 'Beat', icon: 'milestone' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-akt', label: 'Act', icon: 'layers' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-subplot', label: 'Subplot', icon: 'git-branch' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-pov', label: 'POV', icon: 'user' });
	renderNotionTh(trHead, { cls: 'ff-pg-th-status', label: 'Status', icon: 'lock' });

	// TBODY
	const tbody = table.createEl('tbody');

	let index = 1;
	for (const scene of state.data.scenes) {
		const isSelected = state.selection?.kind === 'scene' && state.selection.sceneFilePath === scene.filePath;
		const tr = tbody.createEl('tr', {
			cls: `ff-pg-list-tr${isSelected ? ' is-selected' : ''}`,
		});

		// #
		tr.createEl('td', { cls: 'ff-pg-td-num', text: String(scene.sequence ?? index++) });

		// SCENE
		tr.createEl('td', { cls: 'ff-pg-td-scene', text: scene.title });

		// BEAT
		tr.createEl('td', { cls: 'ff-pg-td-beat', text: scene.beat || '—' });

		// ACT
		tr.createEl('td', { cls: 'ff-pg-td-akt', text: scene.act ? `Act ${scene.act}` : 'Act 1' });

		// SUBPLOT
		const subText = scene.subplots?.join(', ') || '—';
		const tdSub = tr.createEl('td', { cls: 'ff-pg-td-subplot' });
		if (scene.subplots && scene.subplots.length > 0) {
			for (const sp of scene.subplots) {
				tdSub.createSpan({ cls: 'ff-pg-subplot-tag', text: sp });
			}
		} else {
			tdSub.setText('—');
		}

		// POV
		tr.createEl('td', { cls: 'ff-pg-td-pov', text: scene.pov || '—' });

		// STATUS
		const tdStatus = tr.createEl('td', { cls: 'ff-pg-td-status' });
		const statusText = scene.status || 'approved';
		tdStatus.createSpan({
			cls: `ff-pg-status-pill is-${statusText}`,
			text: statusText,
		});

		// Kliknięcie w wiersz
		tr.addEventListener('click', () => {
			callbacks.onSelectScene(scene.filePath);
		});
		tr.addEventListener('dblclick', (event) => {
			event.preventDefault();
			event.stopPropagation();
			callbacks.onEditScene?.(scene.filePath);
		});
	}

	addResizableTableColumns(table, state, 'scenes');
	return scrollWrap;
}
