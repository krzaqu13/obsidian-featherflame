import type { Beat } from '../../models/Beat';
import type { Arc } from '../../models/Arc';
import type { Subplot } from '../../models/Subplot';
import type { Mechanic } from '../../models/Mechanic';
import type { Secret } from '../../models/Secret';
import type { Scene } from '../../models/Scene';
import type { Character } from '../../models/Character';
import type { Decision } from '../../models/Decision';
import { cellValue, columnSubcolumns, visibleColumnSubcolumns } from '../../services/PlotGridReader';
import { buildSectionId } from '../../services/beatSectionsLogic';
import type { PlotGridFieldMapping } from '../../models/PlotGridMapping';
import { resolveArcFoundationValue } from '../../services/arcDefinitionLogic';
import { resolveSecretReferencedBeatPaths } from '../../services/secretMatchingLogic';
import type { FrontmatterKeyFilePlan } from '../../services/frontmatterKeys';
import {
	findDecisionById,
	findDecisionDependencyCycles,
} from '../../services/openQuestionsLogic';

export interface ValidationIssue {
	severity: 'warn' | 'info';
	title: string;
	detail: string;
	/** Ścieżka pliku lub wzorzec (do wyświetlenia). */
	source: string;
	action?: 'normalize-frontmatter';
}

export interface ValidationResult {
	issues: ValidationIssue[];
	/** Krótkie opisy reguł, które przeszły pomyślnie. */
	ok: Array<{ title: string; detail: string }>;
}

type AnyColumn = Arc | Subplot | Mechanic;

/** Zwraca wszystkie unikalne id sekretów wymienione w beatach. */
function allSecretIds(beats: Beat[]): Set<string> {
	const ids = new Set<string>();
	for (const b of beats) {
		for (const id of [
			...b.sekretZasiew,
			...b.sekretCzesciowo,
			...b.sekretPelne,
			...b.sekretPodwazenie,
		]) {
			if (id) ids.add(id);
		}
	}
	return ids;
}

/**
 * Zwraca listę rodzajów zdarzeń danego sekretu w danym beacie.
 */
function kindsOfSecret(beat: Beat, secretId: string): string[] {
	const kinds: string[] = [];
	if (beat.sekretZasiew.includes(secretId))     kinds.push('zasiew');
	if (beat.sekretCzesciowo.includes(secretId))  kinds.push('częściowo');
	if (beat.sekretPelne.includes(secretId))      kinds.push('pełna');
	if (beat.sekretPodwazenie.includes(secretId)) kinds.push('podważenie');
	return kinds;
}

/**
 * Walidator PlotGrid v2.
 * Implementuje 11 reguł z wytycznych i symulacji.
 */
export function validatePlotGrid(
	beats: Beat[],
	arcs: Arc[],
	subplots: Subplot[],
	mechanics: Mechanic[],
	secrets: Secret[],
	scenes: Scene[],
	mappings: PlotGridFieldMapping[] = [],
	characters: Character[] = [],
	frontmatterKeyChanges: FrontmatterKeyFilePlan[] = [],
	decisions: Decision[] = [],
): ValidationResult {
	const issues: ValidationIssue[] = [];
	const ok: Array<{ title: string; detail: string }> = [];

	const secretById = new Map(secrets.map(s => [s.id, s]));
	const beatByName = new Map(beats.map(b => [b.name, b]));
	const allCols: AnyColumn[] = [...arcs, ...subplots, ...mechanics];

	for (const plan of frontmatterKeyChanges) {
		issues.push({
			severity: 'info',
			title: 'Klucze frontmattera wymagają ujednolicenia',
			detail: plan.changes
				.map(change => `Odczytano \`${change.from}\` jako \`${change.to}\`.`)
				.join(' '),
			source: plan.filePath,
			action: 'normalize-frontmatter',
		});
	}

	// Zbiór poprawnych identyfikatorów sekcji (ze slugami) → używane przez V8
	const validSectionIds = new Set<string>();
	const validOwnerBaseIds = new Set<string>();
	for (const arc of arcs) {
		const subs = columnSubcolumns(arc);
		const baseId = buildSectionId('arc', arc.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const sub of subs) {
			validSectionIds.add(buildSectionId('arc', arc.id, sub.slug));
		}
	}
	for (const sub of subplots) {
		const subs = columnSubcolumns(sub);
		const baseId = buildSectionId('subplot', sub.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const s of subs) {
			validSectionIds.add(buildSectionId('subplot', sub.id, s.slug));
		}
	}
	for (const mech of mechanics) {
		const subs = columnSubcolumns(mech);
		const baseId = buildSectionId('mechanic', mech.id, null);
		validOwnerBaseIds.add(baseId);
		if (subs.length === 0) validSectionIds.add(baseId);
		for (const m of subs) {
			validSectionIds.add(buildSectionId('mechanic', mech.id, m.slug));
		}
	}

	// ---- Walidacje sekretów ------------------------------------------------

	const referencedIds = allSecretIds(beats);

	// V1: Sekret wskazany w sekret_* beatu bez pliku Sekretu
	const secretsWithoutFile: string[] = [];
	for (const id of referencedIds) {
		if (!secretById.has(id)) {
			secretsWithoutFile.push(id);
			const where = beats
				.filter(b => kindsOfSecret(b, id).length > 0)
				.map(b => `${b.name} (${kindsOfSecret(b, id).join(', ')})`)
				.join('; ');
			issues.push({
				severity: 'warn',
				title: `Brak pliku sekretu: ${id}`,
				detail: `Wskazują go: ${where}. Bez pliku brakuje prawdy, wiedzących i celu odsłony.`,
				source: `Sekrety/${id}.md`,
			});
		}
	}
	if (secretsWithoutFile.length === 0) {
		ok.push({
			title: 'Wszystkie sekrety mają plik',
			detail: 'Każdy id z sekret_* odpowiada plikowi w folderze Sekrety/.',
		});
	}

	// V2: cel odsłony jest wymagany i musi wskazywać istniejący beat.
	for (const s of secrets) {
		if (!s.revealTarget) {
			issues.push({
				severity: s.statusZrodla === 'puste' ? 'info' : 'warn',
				title: `Brak beatu odsłony: ${s.id}`,
				detail: 'Sekret nie ma przypisanego reveal_target.',
				source: s.filePath,
			});
		} else if (!beatByName.has(s.revealTarget)) {
			issues.push({
				severity: 'warn',
				title: `Cel odsłony nie jest beatem: ${s.id}`,
				detail: `reveal_target wskazuje „${s.revealTarget}", a takiego beatu nie ma w zestawie.`,
				source: s.filePath,
			});
		}

		// D1-D4: spójność zależności decyzji i statusów.
		const looksLikeDecisionId = (value: string): boolean =>
			/^#?\d+(?:\.\d+)?$/.test(value.trim()) || /^D\d+$/i.test(value.trim());
		for (const decision of decisions) {
			for (const id of [...decision.zalezyOd, ...decision.zastepuje]) {
				if (!findDecisionById(decisions, id)) {
					issues.push({
						severity: 'warn',
						title: `Brak decyzji o id ${id}`,
						detail: `Decyzja #${decision.id} odwołuje się do nieistniejącej decyzji w polu zależności lub zastąpienia.`,
						source: decision.filePath,
					});
				}
			}
			for (const id of decision.odblokowuje.filter(looksLikeDecisionId)) {
				if (!findDecisionById(decisions, id)) {
					issues.push({
						severity: 'warn',
						title: `Brak odblokowywanej decyzji o id ${id}`,
						detail: `Decyzja #${decision.id} wskazuje nieistniejącą decyzję w polu odblokowuje.`,
						source: decision.filePath,
					});
				}
			}
			if (decision.status === 'rozstrzygniete') {
				for (const id of decision.zalezyOd) {
					const dependency = findDecisionById(decisions, id);
					if (dependency && dependency.status !== 'rozstrzygniete') {
						issues.push({
							severity: 'warn',
							title: `Rozstrzygnięta decyzja zależy od otwartej: ${decision.id}`,
							detail: `Decyzja #${decision.id} jest rozstrzygnięta, ale zależność #${dependency.id} ma status ${dependency.status}.`,
							source: decision.filePath,
						});
					}
				}
			}
			if (decision.status === 'otwarte') {
				for (const dependent of decisions) {
					if (dependent.status !== 'rozstrzygniete') continue;
					if (dependent.zalezyOd.some(id => findDecisionById(decisions, id)?.id === decision.id)) {
						issues.push({
							severity: 'warn',
							title: `Otwarta decyzja ma rozstrzygniętą zależną: ${decision.id}`,
							detail: `Decyzja #${dependent.id} jest rozstrzygnięta mimo zależności od otwartej decyzji #${decision.id}.`,
							source: decision.filePath,
						});
					}
				}
			}
		}
		for (const cycle of findDecisionDependencyCycles(decisions)) {
			issues.push({
				severity: 'warn',
				title: `Cykl zależności decyzji: ${cycle.join(' → ')}`,
				detail: 'Usuń co najmniej jedną zależność z tego cyklu.',
				source: 'Decyzje/*.md',
			});
		}
	}

	// V3: Sekret bez odsłony pełnej
	for (const s of secrets) {
		const hasFull = beats.some(b => b.sekretPelne.includes(s.id));
		if (!hasFull) {
			const refPaths = resolveSecretReferencedBeatPaths(s, beats);
			const isDraftOrRef = s.statusZrodla === 'puste' || refPaths.size > 0;
			issues.push({
				severity: isDraftOrRef ? 'info' : 'warn',
				title: `Brak odsłony pełnej: ${s.id}`,
				detail: refPaths.size > 0
					? 'Sekret wskazuje beaty przez Beat/reveal_target, ale żaden beat nie ma jeszcze znacznika sekret_pelne.'
					: 'Sekret ma plik, ale żaden beat nie zawiera znacznika sekret_pelne.',
				source: s.filePath,
			});
		}
	}

	// V4: Odsłona pełna bez wcześniejszego zasiewu
	for (const s of secrets) {
		if (!s.zasiewWymagany) continue;
		const revealBeat = beats.find(b => b.sekretPelne.includes(s.id))
			?? (s.revealTarget ? beatByName.get(s.revealTarget) : undefined);
		if (!revealBeat) continue;
		const seeded = beats.some(
			b => b.order <= revealBeat.order && b.sekretZasiew.includes(s.id),
		);
		if (!seeded) {
			issues.push({
				severity: 'warn',
				title: `Odsłona pełna bez zasiewu: ${s.id}`,
				detail: `Beat odsłony „${revealBeat.name}" nie ma wcześniejszego zasiewu. Jeśli zamierzone, ustaw zasiew_wymagany: nie w pliku sekretu.`,
				source: revealBeat.filePath,
			});
		}
	}

	// V5: Kilka odsłon pełnych tego samego sekretu w jednym beacie
	// (reguła z wytycznych: "odsłony po jednej")
	for (const b of beats) {
		if (b.sekretPelne.length > 1) {
			issues.push({
				severity: 'warn',
				title: `Kilka odsłon pełnych w jednym beacie: ${b.name}`,
				detail: `${b.sekretPelne.length} odsłon pełnych (${b.sekretPelne.join(', ')}). Reguła „odsłony po jednej" — rozważ podział na kolejne beaty.`,
				source: b.filePath,
			});
		}
	}

	// V6: Odsłona pełna przed reveal_target
	for (const s of secrets) {
		if (!s.revealTarget) continue;
		const targetBeat = beatByName.get(s.revealTarget);
		if (!targetBeat) continue;
		const fullBeat = beats.find(b => b.sekretPelne.includes(s.id));
		if (fullBeat && fullBeat.order < targetBeat.order) {
			issues.push({
				severity: 'warn',
				title: `Odsłona pełna przed celem: ${s.id}`,
				detail: `Odsłona pełna w „${fullBeat.name}" (Order ${fullBeat.order}), ale reveal_target to „${s.revealTarget}" (Order ${targetBeat.order}).`,
				source: s.filePath,
			});
		}
	}

	// ---- Walidacje kolumn --------------------------------------------------

	// V7: Pusta podkolumna (zadeklarowana, ale żaden beat nie ma treści)
	const emptySubcols: string[] = [];
	for (const arc of arcs) {
		const visible = visibleColumnSubcolumns(arc);
		const subs = visible.length > 0 ? visible : [null];
		for (const sub of subs) {
			const filled = beats.some(b => cellValue(b, arc.id, sub?.slug ?? null, 'arc').length > 0);
			if (!filled) {
				emptySubcols.push(sub ? `${arc.nazwa} · ${sub.label}` : arc.nazwa);
				issues.push({
					severity: 'info',
					title: `Pusta kolumna: ${sub?.label ?? arc.nazwa}`,
					detail: `Kolumna istnieje (${sub ? `podkolumna w arcu „${arc.nazwa}"` : `arc „${arc.nazwa}"`}), ale żaden beat nie ma w niej treści.`,
					source: arc.filePath,
				});
			}
		}
	}
	for (const sub of subplots) {
		const visible = visibleColumnSubcolumns(sub);
		const subs = visible.length > 0 ? visible : [null];
		for (const s of subs) {
			const filled = beats.some(b => cellValue(b, sub.id, s?.slug ?? null, 'subplot').length > 0);
			if (!filled) {
				emptySubcols.push(s ? `${sub.nazwa} · ${s.label}` : sub.nazwa);
				issues.push({
					severity: 'info',
					title: `Pusta kolumna: ${s?.label ?? sub.nazwa}`,
					detail: `Subplot „${sub.nazwa}" nie ma treści w żadnym beacie.`,
					source: sub.filePath,
				});
			}
		}
	}

	// V8: Walidacja sekcji w treści beatów (pkt 8 specyfikacji) oraz pozostałości starego formatu
	const unknownIds: string[] = [];
	const legacyBeats: string[] = [];
	for (const b of beats) {
		for (const issue of b.sectionIssues ?? []) {
			if (issue.kind === 'unclosed-start' || issue.kind === 'orphan-end') {
				issues.push({
					severity: 'warn',
					title: `Uszkodzony marker sekcji w beacie: ${b.name}`,
					detail: `${issue.detail} (linia ${issue.line}). Użyj polecenia „Uzupełnij sekcje beatu".`,
					source: b.filePath,
				});
			} else if (issue.kind === 'duplicate-section') {
				issues.push({
					severity: 'warn',
					title: `Zduplikowana sekcja w beacie: ${b.name}`,
					detail: `${issue.detail} (linia ${issue.line}).`,
					source: b.filePath,
				});
			} else if (issue.kind === 'unknown-status-prefix') {
				issues.push({
					severity: 'info',
					title: `Nierozpoznany prefiks statusu w beacie: ${b.name}`,
					detail: `${issue.detail} (linia ${issue.line}).`,
					source: b.filePath,
				});
			}
		}

		for (const secId of b.bodySectionIds ?? []) {
			if (validSectionIds.has(secId)) continue;
			// Sekcja bez podkolumny dla kolumny z podkolumnami jest dozwolona tymczasowo, jeśli ma wpisy (pkt 4.5)
			if (validOwnerBaseIds.has(secId) && (b.cells[secId]?.length ?? 0) > 0) continue;
			if (!unknownIds.includes(secId)) unknownIds.push(secId);
			issues.push({
				severity: 'warn',
				title: `Nieznany identyfikator sekcji: ${secId}`,
				detail: `Beat „${b.name}" zawiera sekcję ${secId}, ale nie odpowiada ona żadnej kolumnie/podkolumnie.`,
				source: b.filePath,
			});
		}

		if (b.legacyCellKeys && b.legacyCellKeys.length > 0) {
			legacyBeats.push(`${b.name} (${b.legacyCellKeys.length})`);
			issues.push({
				severity: 'warn',
				title: `Stary format we frontmatterze: ${b.name}`,
				detail: `Beat nadal ma klucze frontmattera (${b.legacyCellKeys.slice(0, 4).join(', ')}${b.legacyCellKeys.length > 4 ? '…' : ''}). Uruchom „Napraw strukturę".`,
				source: b.filePath,
			});
		}
	}
	if (unknownIds.length === 0) {
		ok.push({
			title: 'Nieznane sekcje komórek: 0',
			detail: 'Każda sekcja w beatach odpowiada kolumnie lub podkolumnie z pliku właściciela.',
		});
	}
	if (legacyBeats.length === 0 && beats.length > 0) {
		ok.push({
			title: 'Format beatów: aktualny',
			detail: 'Żaden beat nie zawiera pozostałości komórek we frontmatterze.',
		});
	}

	// V9: Scena z Subplot bez dopasowania do nazwa w plikach Arc/Subplot
	const knownNazwy = new Set([
		...arcs.map(a => a.nazwa),
		...subplots.map(s => s.nazwa),
	]);
	const badSceneSubplots: string[] = [];
	for (const scene of scenes) {
		for (const sp of (scene.subplots ?? [])) {
			if (!knownNazwy.has(sp)) {
				badSceneSubplots.push(`${scene.title}: „${sp}"`);
				issues.push({
					severity: 'warn',
					title: `Scena z nieznanym Subplot: ${scene.title}`,
					detail: `Pole Subplot „${sp}" nie pasuje do żadnego pola nazwa w plikach Arc/Subplot.`,
					source: scene.filePath,
				});
			}
		}
	}
	if (badSceneSubplots.length === 0 && scenes.length > 0) {
		ok.push({
			title: 'Sceny: pola Subplot zgodne',
			detail: 'Wszystkie wartości Subplot w scenach pasują do nazw arców/subplotów.',
		});
	}

	// V10: reguła „Class: Test jest pomijany" nie jest sprawdzana — reader
	// filtruje te pliki na poziomie wczytywania. Nie raportujemy jej jako OK,
	// żeby panel walidacji nie pokazywał zielonego potwierdzenia nieistniejącego testu.

	// V11: Beaty bez StoryTension
	const missingTension = beats.filter(b => b.tension == null).length;
	if (missingTension > 0) {
		issues.push({
			severity: 'info',
			title: `Brak StoryTension w ${missingTension} z ${beats.length} beatów`,
			detail: 'Oś Y wykresu napięcia ma dane tylko dla beatów z wypełnionym StoryTension.',
			source: 'Beaty/*.md',
		});
	} else if (beats.length > 0) {
		ok.push({
			title: 'Napięcie: wszystkie beaty wypełnione',
			detail: 'Każdy beat ma wartość StoryTension.',
		});
	}

	// V12: to samo pole zmapowane dwukrotnie — wynik zależy od kolejności wpisów.
	const seenSources = new Set<string>();
	const duplicatedSources = new Set<string>();
	for (const mapping of mappings) {
		const key = mapping.pole.toLowerCase();
		if (seenSources.has(key)) duplicatedSources.add(key);
		seenSources.add(key);
	}
	if (duplicatedSources.size > 0) {
		issues.push({
			severity: 'warn',
			title: 'Powielone mapowania pól',
			detail: `Pola zmapowane więcej niż raz: ${[...duplicatedSources].join(', ')}. Wartość trafia do wszystkich celów.`,
			source: 'Class: Book → plotgrid_field_map',
		});
	}

	// V13: podkolumna arcu bez własnej definicji — podpowiedź, nie błąd.
	// Nazwy odpowiadające polom fundamentu (Rana/Kłamstwo/Prawda/Want/Need)
	// są uznawane za zdefiniowane, jeśli dane pole fundamentu jest wypełnione.
	const missingDefinitions: string[] = [];
	for (const arc of arcs) {
		for (const sub of arc.podkolumny) {
			if (arc.hiddenPodkolumny?.includes(sub)) continue;
			const hasDef = Boolean(arc.definitions?.[sub]?.trim());
			const hasFoundation = Boolean(resolveArcFoundationValue(arc, sub));
			if (!hasDef && !hasFoundation) missingDefinitions.push(`${arc.nazwa} → ${sub}`);
		}
	}
	if (missingDefinitions.length > 0) {
		issues.push({
			severity: 'info',
			title: `Brak definicji dla ${missingDefinitions.length} podkolumn`,
			detail: missingDefinitions.slice(0, 6).join('; '),
			source: 'Arcy/*.md',
		});
	} else if (arcs.length > 0) {
		ok.push({
			title: 'Definicje podkolumn: kompletne',
			detail: 'Każda widoczna podkolumna łuku ma własną definicję.',
		});
	}

	// V14: Właściciele łuków (Arc.owner) w obsadzie (Class: Character)
	if (characters.length > 0) {
		const charNames = new Set(characters.map(c => c.name.trim().toLowerCase()));
		const charIds = new Set(characters.map(c => c.id.trim().toLowerCase()));
		for (const arc of arcs) {
			if (!arc.owner) continue;
			const ownerNorm = arc.owner.trim().toLowerCase();
			if (!charNames.has(ownerNorm) && !charIds.has(ownerNorm)) {
				issues.push({
					severity: 'info',
					title: `Właściciel arcu poza obsadą: ${arc.owner}`,
					detail: `Łuk „${arc.nazwa}” wskazuje „${arc.owner}”, ale brak pasującego pliku Class: Character.`,
					source: arc.filePath,
				});
			}
		}
	}

	return { issues, ok };
}
