import type { Beat } from '../models/Beat';
import type { Secret, SecretEventKind } from '../models/Secret';

const EVENT_FM_KEYS: Record<SecretEventKind, { primary: string; legacy: string }> = {
	zasiew: { primary: 'secret_seed', legacy: 'sekret_zasiew' },
	czesciowo: { primary: 'secret_partial', legacy: 'sekret_czesciowo' },
	pelne: { primary: 'secret_reveal', legacy: 'sekret_pelne' },
	podwazenie: { primary: 'secret_undermine', legacy: 'sekret_podwazenie' },
};

export function secretEventKeys(kind: SecretEventKind): { primary: string; legacy: string } {
	return EVENT_FM_KEYS[kind];
}

function normToken(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9.]+/g, ' ')
		.trim();
}

function findBeatByToken(token: string, beats: Beat[]): Beat | undefined {
	const needle = normToken(token);
	if (!needle) return undefined;
	if (/^\d+\.\d+$/.test(token.trim())) {
		const byNumberedName = beats.find(beat => normToken(beat.name).startsWith(needle));
		if (byNumberedName) return byNumberedName;
	}
	const order = Number.parseInt(token.trim().replace(/^#/, ''), 10);
	if (Number.isFinite(order)) {
		const byOrder = beats.find(beat => beat.order === order);
		if (byOrder) return byOrder;
	}
	const exact = beats.find(b => normToken(b.name) === needle);
	if (exact) return exact;
	return beats.find(b => {
		const bNorm = normToken(b.name);
		return bNorm.includes(needle) || needle.includes(bNorm);
	});
}

export interface SecretBeatLinkProposal {
	beats: Beat[];
	unmatchedTokens: string[];
}

/** Proponuje beaty z pola tekstowego Beat; nie zapisuje ani nie mutuje żadnych danych. */
export function proposeSecretBeatLinks(secret: Secret, beats: Beat[]): SecretBeatLinkProposal {
	const tokens = (secret.beatRef ?? '')
		.split(/[,;]+/)
		.map(token => token.trim())
		.filter(Boolean);
	const selected = new Map<string, Beat>();
	const unmatchedTokens: string[] = [];

	for (const token of tokens) {
		const rangeParts = token.split(/\s*[–—-]\s*/).map(part => part.trim()).filter(Boolean);
		if (rangeParts.length === 2) {
			const startBeat = findBeatByToken(rangeParts[0]!, beats);
			const endBeat = findBeatByToken(rangeParts[1]!, beats);
			if (startBeat && endBeat) {
				const low = Math.min(startBeat.order, endBeat.order);
				const high = Math.max(startBeat.order, endBeat.order);
				for (const beat of beats) {
					if (beat.order >= low && beat.order <= high) selected.set(beat.filePath, beat);
				}
				continue;
			}
		}
		const match = findBeatByToken(token, beats);
		if (match) selected.set(match.filePath, match);
		else unmatchedTokens.push(token);
	}

	return {
		beats: Array.from(selected.values()).sort((a, b) => a.order - b.order),
		unmatchedTokens,
	};
}

/**
 * Zwraca zbiór `filePath` beatów powiązanych tekstowo z sekretem przez pole
 * `Beat:` (np. "Prolog" lub "Hook, Calling, 8.01–12.01") lub `reveal_target`.
 */
export function resolveSecretReferencedBeatPaths(secret: Secret, beats: Beat[]): Set<string> {
	const paths = new Set<string>();
	if (secret.revealTarget) {
		const target = findBeatByToken(secret.revealTarget, beats);
		if (target) paths.add(target.filePath);
	}
	if (!secret.beatRef) return paths;

	const tokens = secret.beatRef
		.split(/[,;]+/)
		.map(t => t.trim())
		.filter(Boolean);

	for (const token of tokens) {
		const rangeParts = token.split(/\s*[–—-]\s*/).map(p => p.trim()).filter(Boolean);
		if (rangeParts.length === 2) {
			const startBeat = findBeatByToken(rangeParts[0]!, beats);
			const endBeat = findBeatByToken(rangeParts[1]!, beats);
			if (startBeat && endBeat) {
				const minOrder = Math.min(startBeat.order, endBeat.order);
				const maxOrder = Math.max(startBeat.order, endBeat.order);
				for (const b of beats) {
					if (b.order >= minOrder && b.order <= maxOrder) paths.add(b.filePath);
				}
				continue;
			}
		}
		const single = findBeatByToken(token, beats);
		if (single) paths.add(single.filePath);
	}

	return paths;
}
