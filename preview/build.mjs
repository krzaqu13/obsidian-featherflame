import esbuild from 'esbuild';
import fs from 'node:fs';

fs.mkdirSync('preview/dist', { recursive: true });
for (const f of ['index.html', 'theme.css']) fs.copyFileSync(`preview/${f}`, `preview/dist/${f}`);
fs.copyFileSync('styles.css', 'preview/dist/plugin.css');

const context = await esbuild.context({
	entryPoints: ['preview/main.ts'],
	bundle: true,
	outfile: 'preview/dist/main.js',
	alias: { obsidian: './preview/obsidian-shim.ts' },
});

if (process.argv[2] === 'build') {
	await context.rebuild();
	await context.dispose();
} else {
	await context.watch();
	const port = Number(process.env.PORT) || 5173;
	await context.serve({ servedir: 'preview/dist', port, host: '0.0.0.0' });
	console.log(`Podgląd: http://localhost:${port}`);
}
