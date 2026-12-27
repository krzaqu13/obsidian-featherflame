// Lista plików ponad limit rozmiaru, od największego. Tylko odczyt.
import fs from 'node:fs';
import path from 'node:path';

const LIMITS = { '.ts': 400, '.css': 500 };
const rows = fs
	.readdirSync('src', { recursive: true })
	.map((rel) => path.join('src', rel).replace(/\\/g, '/'))
	.filter((file) => LIMITS[path.extname(file)])
	.map((file) => ({ file, lines: fs.readFileSync(file, 'utf8').split('\n').length - 1 }))
	.filter(({ file, lines }) => lines > LIMITS[path.extname(file)])
	.sort((a, b) => b.lines - a.lines);

console.log(`Plików ponad limit: ${rows.length}`);
for (const { file, lines } of rows.slice(0, 10)) console.log(`${lines}\t${file}`);
