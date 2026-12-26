// Przebudowuje mapy Graphify. `npm run graphs` = wszystkie, `-- --areas-only` = tylko obszary.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// Każda mapa obszaru: foldery i pliki (bez podfolderów wymienionych w `skip`).
const AREAS = {
	writing: {
		include: ['src/areas/writing', 'src/services/SceneReader.ts', 'src/services/StoryGraphReader.ts', 'src/services/beatSectionsLogic.ts'],
		skip: ['src/areas/writing/plotgrid', 'src/areas/writing/PlotGridView.ts', 'src/areas/writing/PlotGridValidator.ts'],
	},
	plotgrid: {
		include: ['src/areas/writing/plotgrid', 'src/areas/writing/PlotGridView.ts', 'src/areas/writing/PlotGridValidator.ts', 'src/services/PlotGridReader.ts', 'src/services/plotGridWriter.ts'],
	},
	worldbuilding: { include: ['src/areas/worldbuilding'] },
	connections: { include: ['src/areas/connections'] },
};

const graphify = (...args) => execFileSync('graphify', args, { stdio: 'inherit' });

if (!process.argv.includes('--areas-only')) graphify('update', '.');

for (const [area, { include, skip = [] }] of Object.entries(AREAS)) {
	// `graphify extract` czyta tylko jeden folder, więc zbieramy pliki w tymczasowym.
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `featherflame-${area}-`));
	try {
		const skipped = skip.map((p) => path.resolve(p));
		for (const item of include) {
			fs.cpSync(item, path.join(tmp, item), {
				recursive: true,
				filter: (src) => !skipped.includes(path.resolve(src)),
			});
		}
		graphify('extract', tmp, '--code-only', '--out', tmp);
		graphify('cluster-only', tmp, '--no-label', '--no-viz');
		const out = path.join('graphify-out', area);
		fs.mkdirSync(out, { recursive: true });
		for (const file of ['graph.json', 'GRAPH_REPORT.md']) {
			fs.copyFileSync(path.join(tmp, 'graphify-out', file), path.join(out, file));
		}
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}
