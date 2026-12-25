import './dom';
import { beats, arcs, characters, profile } from './data';
import { renderArcStudioLayout } from '../src/areas/worldbuilding/characterArcs/ArcStudioLayout';
import { renderStudioArcSidebar } from '../src/areas/worldbuilding/characterArcs/StudioArcSidebar';
import { renderStudioBeatInspector } from '../src/areas/worldbuilding/characterArcs/StudioBeatInspector';
import type { ArcStudioMode } from '../src/areas/worldbuilding/characterArcs/StudioHeaderBar';
import type { CharactersStudioSelection } from '../src/areas/worldbuilding/characterArcs/arcStudioTypes';
import { getProfileAnchors, validateArcAxis } from '../src/services/arcAxisLogic';
import type { ArcElementDef } from '../src/models/StructureProfile';

let selection: CharactersStudioSelection = { kind: 'arc', arcId: arcs[0]!.id };
let beatPath = beats[0]!.filePath;
let mode: ArcStudioMode = 'chart';
let showTension = true;
let showPacing = false;
let comparisonArcId: string | undefined;

const left = document.getElementById('left')!;
const center = document.getElementById('center')!;
const right = document.getElementById('right')!;

function setPosition(path: string, value?: number): void {
	const beat = beats.find(b => b.filePath === path);
	if (!beat || selection.kind !== 'arc') return;
	beat.arcPositions ??= {};
	if (value === undefined) delete beat.arcPositions[selection.arcId];
	else beat.arcPositions[selection.arcId] = value;
	render();
}

function toggleAnchor(path: string, def: ArcElementDef): void {
	const beat = beats.find(b => b.filePath === path);
	if (!beat || selection.kind !== 'arc') return;
	const list = ((beat.arcAnchors ??= {})[selection.arcId] ??= []);
	const i = list.indexOf(def.key);
	if (i < 0) list.push(def.key); else list.splice(i, 1);
	render();
}

function selectBeat(path: string): void { beatPath = path; render(); }

function render(): void {
	left.empty(); center.empty(); right.empty();
	const arc = selection.kind === 'arc' ? arcs.find(a => selection.kind === 'arc' && a.id === selection.arcId) : undefined;

	renderStudioArcSidebar(left.createDiv('ff-wb-arc-studio'), {
		arcs, characters, beats, profile, inLeftSidebar: true,
		selectedArcId: arc?.id,
		selectedCharacterPath: selection.kind === 'character' ? selection.filePath : undefined,
		onSelectArc: id => { selection = { kind: 'arc', arcId: id }; comparisonArcId = undefined; render(); },
		onSelectCharacter: path => { selection = { kind: 'character', filePath: path }; render(); },
		onCreateArcForCharacter: () => {},
	});

	renderArcStudioLayout(center, {
		arcs, characters, beats, profile, selection, mode, showTension, showPacing, comparisonArcId,
		selectedBeatPath: beatPath,
		onModeChange: m => { mode = m; render(); },
		onSelectBeat: selectBeat,
		onSetBeatPosition: setPosition,
		onToggleAnchor: toggleAnchor,
		onToggleTension: () => { showTension = !showTension; render(); },
		onTogglePacing: () => { showPacing = !showPacing; render(); },
		onComparisonChange: id => { comparisonArcId = id; render(); },
		// Zapisy do plików i modale Obsidiana są w podglądzie wyłączone.
		onEditFoundationField: () => {}, onCreateArc: () => {},
		onOpenCharacterFile: () => {}, onExportChart: () => {},
	});

	if (arc) {
		renderStudioBeatInspector(right.createDiv('ff-wb-arc-studio ff-wb-arc-studio-inspector-host'), {
			arc, beat: beats.find(b => b.filePath === beatPath),
			anchors: getProfileAnchors(profile),
			validations: validateArcAxis(arc, beats, profile),
			onSetPosition: setPosition,
			onClearPosition: path => setPosition(path),
			onToggleAnchor: toggleAnchor,
			onJumpToBeat: selectBeat,
			inRightSidebar: true,
		} as Parameters<typeof renderStudioBeatInspector>[1]);
	}
}

render();
