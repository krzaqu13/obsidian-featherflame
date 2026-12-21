import type { Arc } from '../../../models/Arc';
import type { Beat } from '../../../models/Beat';
import type { Character } from '../../../models/Character';
import type { StructureProfile } from '../../../models/StructureProfile';

export type CharactersStudioSelection =
	| { kind: 'arc'; arcId: string }
	| { kind: 'character'; filePath: string };

export interface ArcStudioSidebarBridge {
	arcs: Arc[];
	characters: Character[];
	beats: Beat[];
	profile?: StructureProfile;
	selection: CharactersStudioSelection | null;
	onSelectArc: (arcId: string) => void;
	onSelectCharacter: (filePath: string) => void;
	onCreateArcForCharacter: (characterName: string) => void;
}
