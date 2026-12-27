import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASELINE_PATH = path.join(ROOT, 'scripts', 'ui-baseline.json');
const UPDATE = process.argv.includes('--update');

/* ── Reguły (wartości wpisane na sztywno, których liczba nie może rosnąć) ── */

const HEX_RE = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g;
const BORDER_RADIUS_RE = /border-radius\s*:\s*([^;]*?);/gi;
const FONT_SIZE_RE = /font-size\s*:\s*([^;]*?);/gi;
const PX_RE = /\d+(?:\.\d+)?px/g;
const CREATE_EL_BUTTON_RE = /createEl\s*\(\s*["']button["']/g;
const STYLE_ASSIGN_RE = /\.style\.\w+\s*=/g;

/* ── Czyszczenie helperów ── */

function normalizeSep(p) {
	return p.replace(/\\/g, '/');
}

function readRel(rel) {
	return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/* Usuwa zawartość var(...) – hex w zapasowym argumencie var(--x, #ff0000) nie liczy się. */
function stripVar(text) {
	return text.replace(/var\s*\([^)]*\)/g, '');
}

function countAll(re, text) {
	let n = 0;
	let m;
	while ((m = re.exec(text))) n++;
	return n;
}

function countHex(text) {
	return countAll(HEX_RE, stripVar(text));
}

function countPxInDecl(text, declRe) {
	let n = 0;
	let m;
	while ((m = declRe.exec(text))) {
		const decl = m[1];
		let m2;
		while ((m2 = PX_RE.exec(decl))) n++;
	}
	return n;
}

function countBorderRadiusPx(text) {
	return countPxInDecl(text, BORDER_RADIUS_RE);
}

function countFontSizePx(text) {
	return countPxInDecl(text, FONT_SIZE_RE);
}

function countCreateElButton(text) {
	return countAll(CREATE_EL_BUTTON_RE, text);
}

function countStyleAssignment(text) {
	return countAll(STYLE_ASSIGN_RE, text);
}

/* ── Pliki do skanowania ── */

function listTsFiles() {
	const files = [];
	function walk(dir) {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.isFile() && entry.name.endsWith('.ts')) {
				files.push(normalizeSep(path.relative(ROOT, full)));
			}
		}
	}
	walk(path.join(ROOT, 'src'));
	return files.sort();
}

function isUiFile(rel) {
	return rel.startsWith('src/ui/') || rel === 'src/ui';
}

function listCssFiles() {
	const files = [];
	function walk(dir) {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.isFile() && entry.name.endsWith('.css')) {
				files.push(normalizeSep(path.relative(ROOT, full)));
			}
		}
	}
	const stylesDir = path.join(ROOT, 'src', 'styles');
	if (fs.existsSync(stylesDir)) walk(stylesDir);
	return files.sort();
}

/* Które reguły stosować do danego pliku. */
function rulesFor(rel) {
	if (rel === 'src/styles.css') {
		return { hexColors: true, borderRadiusPx: true, fontSizePx: true };
	}
	if (rel.startsWith('src/styles/')) {
		return { hexColors: true, borderRadiusPx: true, fontSizePx: true };
	}
	if (rel.endsWith('.ts')) {
		const r = { hexColors: true };
		if (!isUiFile(rel)) {
			r.createElButton = true;
			r.styleAssignment = true;
		}
		return r;
	}
	return {};
}

function countRulesFor(rel, text) {
	const r = rulesFor(rel);
	const out = {};
	if (r.hexColors) out.hexColors = countHex(text);
	if (r.borderRadiusPx) out.borderRadiusPx = countBorderRadiusPx(text);
	if (r.fontSizePx) out.fontSizePx = countFontSizePx(text);
	if (r.createElButton) out.createElButton = countCreateElButton(text);
	if (r.styleAssignment) out.styleAssignment = countStyleAssignment(text);
	return out;
}

/* ── Baseline ── */

function loadBaseline() {
	if (!fs.existsSync(BASELINE_PATH)) return {};
	try {
		return JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
	} catch {
		return {};
	}
}

function saveBaseline(data) {
	fs.writeFileSync(BASELINE_PATH, JSON.stringify(data, null, 2) + '\n');
}

/* ── Główny przepływ ── */

const tsFiles = listTsFiles();
const cssFiles = listCssFiles();
const scanTargets = tsFiles.concat(cssFiles);

const current = {};
for (const rel of scanTargets) {
	const text = readRel(rel);
	current[rel] = countRulesFor(rel, text);
}

const baseline = loadBaseline();

if (UPDATE) {
	saveBaseline(current);
	console.log(`Baseline zaktualizowany: ${scanTargets.length} plików w ${BASELINE_PATH}`);
	process.exit(0);
}

/* Weryfikacja: żadna liczba w żadnym pliku nie może wzrosnąć względem baseline.
   Nowy plik (brak w baseline) ma punkt odniesienia 0. */
let failures = 0;

for (const [rel, counts] of Object.entries(current)) {
	const base = baseline[rel] || {};
	const rules = rulesFor(rel);
	for (const rule of Object.keys(rules)) {
		const cur = counts[rule] || 0;
		const b = base[rule] ?? 0;
		if (cur > b) {
			failures++;
			console.log(
				`GATES FAIL: ${rel} — reguła "${rule}" wzrosła z ${b} do ${cur}.`,
			);
		}
	}
}

/* Instrukcje dla agentów: wskazane ścieżki muszą istnieć, a UI.md musi wymieniać całe src/ui. */
for (const doc of ['AGENTS.md', 'src/ui/UI.md']) {
	for (const [, ref] of readRel(doc).matchAll(/\b((?:src|scripts|graphify-out)\/[\w./-]*)/g)) {
		const target = ref.replace(/\.$/, '');
		if (!fs.existsSync(path.join(ROOT, target))) {
			failures++;
			console.log(`GATES FAIL: ${doc} wskazuje nieistniejącą ścieżkę "${target}".`);
		}
	}
}
const uiDoc = readRel('src/ui/UI.md');
for (const rel of tsFiles.filter(isUiFile)) {
	if (!uiDoc.includes(rel)) {
		failures++;
		console.log(`GATES FAIL: ${rel} nie jest opisany w src/ui/UI.md.`);
	}
}

/* Rozmiar plików i kierunek importów. Stan zastany jest w size-baseline.json (nie aktualizuje go --update). */
const LINE_LIMITS = { '.ts': 400, '.css': 500 };
const known = JSON.parse(readRel('scripts/size-baseline.json'));

for (const rel of scanTargets) {
	const lines = readRel(rel).split('\n').length - 1;
	const max = known.lines[rel] ?? LINE_LIMITS[path.extname(rel)];
	if (lines > max) {
		failures++;
		console.log(`GATES FAIL: ${rel} ma ${lines} linii (limit ${max}). Wydziel część do nowego pliku.`);
	}
}

// services, models i ui nie sięgają do areas; obszar nie sięga do innego obszaru.
const IMPORT_RE = /(?:\bfrom\s+|\bimport\s*\(\s*|^import\s+)['"](\.[^'"]+)['"]/gm;
for (const rel of tsFiles) {
	for (const [, spec] of readRel(rel).matchAll(IMPORT_RE)) {
		const target = path.posix.join(path.posix.dirname(rel), spec);
		const [, fromLayer, fromArea, fromRest] = rel.split('/');
		const [, toLayer, toArea, toRest] = target.split('/');
		if (toLayer !== 'areas' || !toRest) continue;
		const shared = ['services', 'models', 'ui'].includes(fromLayer);
		const otherArea = fromLayer === 'areas' && fromRest && fromArea !== toArea;
		if ((shared || otherArea) && !known.imports.includes(`${rel} -> ${target}`)) {
			failures++;
			console.log(`GATES FAIL: niedozwolony import ${rel} -> ${target}. Przenieś wspólny kod do services/ lub ui/.`);
		}
	}
}

if (failures > 0) {
	console.log(`\n${failures} reguła(e) naruszona(e). Popraw kod.`);
	process.exit(1);
}

console.log(`Gates OK: ${scanTargets.length} plików, wartości na sztywno, rozmiary i importy w normie.`);
process.exit(0);
