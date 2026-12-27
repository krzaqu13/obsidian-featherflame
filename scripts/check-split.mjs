// Kontrola podziału pliku: `npm run check-split` przed commitem (porównuje z HEAD).
// `npm run check-split -- main` porównuje z podaną gałęzią. Tylko odczyt.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'HEAD';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
const lf = (text) => text.replace(/\r\n/g, '\n');
const before = (file) => {
	try {
		return lf(git('show', `${base}:${file}`));
	} catch {
		return '';
	}
};
const now = (file) => (fs.existsSync(file) ? lf(fs.readFileSync(file, 'utf8')) : '');
let failures = 0;
const fail = (message) => {
	failures++;
	console.log(`SPLIT FAIL: ${message}`);
};

// 1. CSS: sklejone style (w kolejności z esbuild.config.mjs) muszą zostać takie same.
const css = (read) => {
	const list = read('esbuild.config.mjs').match(/const styleParts = \[([^\]]*)\]/)[1];
	return [...list.matchAll(/'([^']+)'/g)]
		.map(([, file]) => read(file))
		.join('\n')
		.replace(/\n\s*\n+/g, '\n')
		.trim();
};
if (css(before) !== css(now)) fail('CSS po sklejeniu różni się od stanu sprzed podziału.');

// 2. Limity w baseline nie mogą urosnąć.
const json = (read, file) => JSON.parse(read(file));
const totals = (data) => {
	const sum = {};
	for (const rules of Object.values(data)) {
		for (const [rule, n] of Object.entries(rules)) sum[rule] = (sum[rule] ?? 0) + n;
	}
	return sum;
};
const uiOld = totals(json(before, 'scripts/ui-baseline.json'));
for (const [rule, n] of Object.entries(totals(json(now, 'scripts/ui-baseline.json')))) {
	if (n > (uiOld[rule] ?? 0)) fail(`ui-baseline.json: suma "${rule}" wzrosła z ${uiOld[rule] ?? 0} do ${n}.`);
}
const sizeOld = json(before, 'scripts/size-baseline.json');
const sizeNew = json(now, 'scripts/size-baseline.json');
for (const [file, n] of Object.entries(sizeNew.lines)) {
	if (!(n <= (sizeOld.lines[file] ?? 0))) fail(`size-baseline.json: nowy lub podniesiony limit dla ${file}.`);
}
if (sizeNew.imports.length > sizeOld.imports.length) fail('size-baseline.json: przybyło wyjątków importów.');

// 3. TS: które linie zniknęły, a które są nowe (do przejrzenia, nie przerywa).
const changed = [
	...git('diff', '--name-only', '--no-renames', base, '--', 'src').split('\n'),
	...git('ls-files', '--others', '--exclude-standard', '--', 'src').split('\n'),
].filter((file) => file.endsWith('.ts'));
const count = new Map();
const add = (text, step) => {
	for (const raw of text.replace(/^(import|export)\b[^;]*?\bfrom\s+['"][^'"]+['"];/gm, '').split('\n')) {
		const line = raw.trim().replace(/^(export |private |public |protected )+/, '');
		if (/[\w'"]/.test(line)) count.set(line, (count.get(line) ?? 0) + step);
	}
};
for (const file of new Set(changed)) {
	add(before(file), -1);
	add(now(file), 1);
}
for (const [title, sign] of [['Zniknęły', -1], ['Nowe', 1]]) {
	const lines = [...count].filter(([, n]) => n * sign > 0);
	if (!lines.length) continue;
	console.log(`\n${title} linie TS (${lines.length}) — każdą trzeba umieć wyjaśnić:`);
	for (const [line] of lines) console.log(`  ${line}`);
}

if (failures) process.exit(1);
console.log('\nKontrola podziału: CSS i limity bez zmian na gorsze.');
