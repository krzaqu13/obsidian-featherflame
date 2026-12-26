// Dopisuje przebudowę map obszarów do hooka post-commit (hook Graphify zostaje).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const hook = execFileSync('git', ['rev-parse', '--git-path', 'hooks/post-commit'], { encoding: 'utf8' }).trim();
const MARK = '# featherflame-graphs';
const block = `${MARK}\n(npm run graphs -- --areas-only > .git/featherflame-graphs.log 2>&1 &)\n`;
const old = fs.existsSync(hook) ? fs.readFileSync(hook, 'utf8') : '#!/bin/sh\n';

if (old.includes(MARK)) {
	console.log('Hook już jest zainstalowany.');
} else {
	// Zaraz po pierwszej linii, bo dalsza część hooka może kończyć się przez `exit`.
	const nl = old.indexOf('\n') + 1;
	fs.writeFileSync(hook, old.slice(0, nl) + block + old.slice(nl), { mode: 0o755 });
	console.log(`Dodano do ${hook}`);
}
