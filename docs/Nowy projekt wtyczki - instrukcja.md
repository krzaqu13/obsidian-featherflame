# Nowy projekt wtyczki Obsidian — instrukcja (esbuild, bez graphify)

Instrukcja odwzorowuje układ katalogów i proces buildu obecnego repozytorium FeatherFlame.
Miejsca do podmiany oznaczono `{{TODO}}`.

## 1. Zakres: co kopiujemy, a co pomijamy

**Kopiujemy:**

- TypeScript w `src/`, bez frameworka UI — czyste API DOM Obsidiana.
- Budowanie przez `esbuild` (`esbuild.config.mjs`) + typecheck przez `tsc -noEmit`.
- Pliki wyjściowe w katalogu głównym: `main.js` i `styles.css` (generowane, nie commitowane).
- Testy `node:test` uruchamiane przez `tsx`.
- Podział na warstwy: `models/`, `services/`, `layout/`, `areas/`, `views/`.

**Pomijamy na razie (graphify):**

- `designs/graph_view/` z plikami `.tsx`, `.svg`, `.png` i osobnym `style.css`.
- JSX/TSX, React oraz bibliotekę wykresów — `tsconfig.json` nie ma `jsx`, esbuild nie ma loaderów dla assetów.
- Wszelkie zależności graficzne/graphify w `package.json`.

Gdy przyjdzie czas na graphify, będzie trzeba dodać: obsługę TSX (`jsx`, loadery esbuild), zależności UI i osobny wpis w `esbuild.config.mjs`. Na tym etapie tego nie robimy.

**Zasady twarde:**

- Obsidian ładuje `main.js`, nie TypeScript — zawsze zbuduj przed przeładowaniem wtyczki.
- W kodzie wtyczki nie używamy Node.js `fs` (tylko w `esbuild.config.mjs`).
- Nie używamy `innerHTML` do budowy UI — `createEl`, `setText`, `appendChild` itd.
- Nie mieszamy logiki obszarów w jednym pliku — `areas/<obszar>/`.

## 2. Struktura katalogów

```
{{nazwa-wtyczki}}/
├── .gitignore
├── esbuild.config.mjs        # konfiguracja buildu + synchronizacja do vaultu
├── main.js                   # GENEROWANY — nie commitujemy
├── manifest.json
├── package.json
├── package-lock.json
├── tsconfig.json
├── styles.css                # GENEROWANY z src/styles.css — nie commitujemy
├── AGENTS.md                 # opcjonalnie: zasady dla agentów
├── src/
│   ├── main.ts               # punkt wejścia, eksport default Plugin
│   ├── settings.ts           # interfejs ustawień + PluginSettingTab
│   ├── constants.ts          # ID widoków, eventy, typy obszarów
│   ├── styles.css            # ŹRÓDŁO prawdy dla CSS
│   ├── models/               # typy domenowe (dane, nie logika)
│   │   └── Area.ts
│   ├── services/             # współdzielona logika i stan
│   │   └── AreaManager.ts
│   ├── layout/               # globalna powłoka: sidebar, topbar, kontener główny
│   │   └── {{Nazwa}}Layout.ts
│   ├── areas/                # logika per obszar funkcjonalny
│   │   ├── AreaRouter.ts
│   │   └── {{obszar}}/       # np. writing/, worldbuilding/, connections/
│   │       └── {{Nazwa}}Area.ts
│   └── views/                # globalne widoki i współdzielone UI
│       └── {{Nazwa}}MainView.ts
└── tests/
    └── {{feature}}.test.ts
```

Kolejność warstw ( własność kodu ):

| Katalog       | Co tam trafia                                                  |
| ------------- | -------------------------------------------------------------- |
| `layout/`     | globalna powłoka aplikacji (sidebar, topbar, kontener główny)  |
| `areas/<x>/`  | logika i widoki konkretnego obszaru                            |
| `services/`   | współdzielona logika, zarządzanie stanem, czytanie plików vault|
| `models/`     | typy domenowe                                                  |
| `views/`      | globalna koordynacja aplikacji i współdzielone elementy UI      |

## 3. Krok po kroku

### 3.1 Inicjalizacja repozytorium

```powershell
mkdir {{nazwa-wtyczki}}
cd {{nazwa-wtyczki}}
git init
npm init -y
```

### 3.2 `package.json`

Zastąp zawartość (`{{id}}`, `{{Nazwa}}`, opis i autora podmień):

```json
{
	"name": "{{id}}-plugin",
	"version": "0.1.0",
	"description": "{{opis wtyczki}}",
	"main": "main.js",
	"type": "module",
	"scripts": {
		"dev": "node esbuild.config.mjs",
		"build": "tsc -noEmit -skipLibCheck && node esbuild.config.mjs production",
		"lint": "eslint .",
		"gates": "echo 'Gates check passed'",
		"test": "node --test --import tsx"
	},
	"keywords": [],
	"license": "MIT",
	"devDependencies": {
		"@types/node": "^22.15.17",
		"esbuild": "0.25.5",
		"esbuild-plugin-copy": "^2.1.1",
		"obsidian": "latest",
		"tsx": "^4.23.15",
		"typescript": "^5.8.3"
	}
}
```

Uwagi:

- `"type": "module"` jest wymagane, bo `esbuild.config.mjs` używa `import` i top-level `await`.
- `format: 'cjs'` w buildzie jest celowy — Obsidian ładuje `main.js` jako CommonJS mimo `type: module` w `package.json`.
- `@codemirror/*` dodaj tylko wtedy, gdy faktycznie importujesz editor (w obecnym repo są w `devDependencies`, bo i tak są `external` i dostarcza je Obsidian).
- `esbuild-plugin-copy` jest zainstalowany i importowany, ale synchronizację plików robi własny plugin `sync-to-vault` — możesz go zostawić dla zgodności lub usunąć.
- `lint` w obecnym repo wskazuje `eslint .`, ale eslint nie jest zainstalowany ani skonfigurowany. Jeśli chcesz działać lint — doinstaluj `eslint` i dodaj konfigurację; inaczej usuń ten script.
- `gates` to placeholder — dowolne własne sprawdzenie.

Instalacja zależności:

```powershell
npm install
```

Wersje z `package-lock.json` odtworzysz też przez `npm ci`.

### 3.3 `tsconfig.json`

Kopia z obecnego projektu (bez `jsx`, bez assetów):

```json
{
	"compilerOptions": {
		"inlineSourceMap": true,
		"inlineSources": true,
		"module": "ESNext",
		"target": "ES2021",
		"strict": true,
		"noImplicitReturns": true,
		"noFallthroughCasesInSwitch": true,
		"noUncheckedIndexedAccess": true,
		"moduleResolution": "node",
		"isolatedModules": true,
		"skipLibCheck": true,
		"forceConsistentCasingInFileNames": true,
		"allowSyntheticDefaultImports": true,
		"lib": ["ES2021", "DOM"]
	},
	"include": ["src/**/*.ts"]
}
```

`strict` i `noUncheckedIndexedAccess` wymuszają bezpieczne indeksowanie tablic/maps (`!`, `??`, guardy) — warto zostawić.

### 3.4 `manifest.json`

Id musi zgadzać się z folderem w `.obsidian/plugins/<id>`:

```json
{
	"id": "{{id}}",
	"name": "{{Nazwa}}",
	"version": "0.1.0",
	"minAppVersion": "1.0.0",
	"description": "{{opis wtyczki}}",
	"author": "{{autor}}",
	"authorUrl": "",
	"isDesktopOnly": true
}
```

### 3.5 `.gitignore`

```
# IDE
.vscode
.idea
*.iml

# Dependencies
node_modules

# Build output — wrzucamy na GitHub Releases, nie commitujemy
main.js
*.map

# Obsidian plugin data (user-specific)
data.json

# Local tooling & temporary files
.devin
.tmp

.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
.trash
ehthumbs.db
Thumbs.db

.obsidian
.obsidian/*
!.obsidian/snippets
.idea/
.vscode/
.vs/
```

### 3.6 `esbuild.config.mjs`

Wzorzec z obecnego repo. Jedyna rzecz do podmiany to `VAULT_DIR`:

```js
import esbuild from 'esbuild';
import process from 'process';
import { copy } from "esbuild-plugin-copy";
import { builtinModules } from 'node:module';

const banner = `/*
THIS IS A GENERATED/BUNDLED FILE BY ESBUILD
Source: {{repo-url}}
*/
`;

const prod = process.argv[2] === 'production';
const VAULT_DIR = "C:\\Users\\{{user}}\\Obsidian-vaults\\{{vault}}\\.obsidian\\plugins\\{{id}}";

const context = await esbuild.context({
	banner: {
		js: banner,
	},
	entryPoints: ['src/main.ts'],
	bundle: true,
	external: [
		'obsidian',
		'electron',
		'@codemirror/autocomplete',
		'@codemirror/collab',
		'@codemirror/commands',
		'@codemirror/language',
		'@codemirror/lint',
		'@codemirror/search',
		'@codemirror/state',
		'@codemirror/view',
		'@lezer/common',
		'@lezer/highlight',
		'@lezer/lr',
		...builtinModules,
	],
	format: 'cjs',
	target: 'es2021',
	logLevel: 'info',
	sourcemap: prod ? false : 'inline',
	treeShaking: true,
	outfile: "main.js",
	minify: prod,
	plugins: [
		{
			name: 'sync-to-vault',
			setup(build) {
				build.onEnd(async () => {
					const fs = await import('node:fs');
					try {
						// Utrzymuj styles.css w root w synchronizacji z src/styles.css
						if (fs.existsSync("src/styles.css")) {
							fs.copyFileSync("src/styles.css", "styles.css");
						}
						fs.copyFileSync("main.js", `${VAULT_DIR}\\main.js`);
						fs.copyFileSync("manifest.json", `${VAULT_DIR}\\manifest.json`);
						fs.copyFileSync("styles.css", `${VAULT_DIR}\\styles.css`);
						console.log("[esbuild] Synced main.js, manifest.json, styles.css to vault!");
					} catch (e) {
						console.error("[esbuild] Failed to sync to vault:", e);
					}
				});
			},
		},
	],
});

if (prod) {
	await context.rebuild();
	process.exit(0);
} else {
	await context.watch();
}
```

Kluczowe elementy i dlaczego:

- `entryPoints: ['src/main.ts']` — jeden punkt wejścia; reszta importów ciągnie się przez `bundle: true`.
- `external` — `obsidian`, `electron`, pakiety CodeMirror/Lezer i `builtinModules` muszą zostać na zewnątrz, bo dostarcza je Obsidian/Electron. Bez tego build się rozjedzie.
- `format: 'cjs'`, `target: 'es2021'` — zgodne z tym, co ładuje Obsidian.
- `sourcemap: 'inline'` w dev (wygoda debugowania), `false` + `minify` w produkcji.
- Plugin `sync-to-vault` kopiuje po każdym rebuildzie: `src/styles.css` → `styles.css` w root, oraz `main.js`, `manifest.json`, `styles.css` do folderu wtyczki w vaultcie. Dzięki temu nie trzeba ręcznie kopiować.
- Jeśli vault nie istnieje, `catch` wypisuje błąd, ale build nie przerywa — możesz rozwijać bez vaultu.

## 4. Szkielet `src/`

### `src/constants.ts`

ID widoków i eventy trzymamy w jednym miejscu, żeby nie rozjechały się między `main.ts` a widokami:

```ts
export const {{PREFIX}}_MAIN_VIEW_TYPE = '{{id}}-main';
export const {{PREFIX}}_SIDEBAR_VIEW_TYPE = '{{id}}-sidebar';

export const {{PREFIX}}_EVENT_AREA_CHANGED = '{{id}}:area-changed';

export type AreaId = 'home' | 'writing' | 'worldbuilding';
```

### `src/settings.ts`

```ts
import { App, PluginSettingTab } from 'obsidian';
import type {{Nazwa}}Plugin from './main';

export interface {{Nazwa}}Settings {
	defaultArea?: string;
}

export const DEFAULT_SETTINGS: {{Nazwa}}Settings = {
	defaultArea: 'home',
};

export class {{Nazwa}}SettingTab extends PluginSettingTab {
	plugin: {{Nazwa}}Plugin;

	constructor(app: App, plugin: {{Nazwa}}Plugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		// nowe sekcje ustawień: new {{Nazwa}}SomeSection(containerEl, this.plugin).render();
	}
}
```

### `src/main.ts`

Minimalny punkt wejścia z rejestracją widoku, ribbonem, komendą i ustawieniami — dokładnie ten wzorzec co w FeatherFlame:

```ts
import { Plugin } from 'obsidian';
import { DEFAULT_SETTINGS, {{Nazwa}}SettingTab, type {{Nazwa}}Settings } from './settings';
import { {{Nazwa}}MainView } from './views/{{Nazwa}}MainView';
import { {{PREFIX}}_MAIN_VIEW_TYPE } from './constants';

export default class {{Nazwa}}Plugin extends Plugin {
	settings!: {{Nazwa}}Settings;

	async onload() {
		await this.loadSettings();

		this.registerView(
			{{PREFIX}}_MAIN_VIEW_TYPE,
			leaf => new {{Nazwa}}MainView(leaf, this),
		);

		this.addRibbonIcon('feather', 'Otwórz {{Nazwa}}', () => {
			void this.openMainView();
		});

		this.addCommand({
			id: 'open-{{id}}',
			name: 'Otwórz {{Nazwa}}',
			callback: () => void this.openMainView(),
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'f' }],
		});

		this.addSettingTab(new {{Nazwa}}SettingTab(this.app, this));
		console.log('{{Nazwa}} loaded.');
	}

	onunload() {
		console.log('{{Nazwa}} unloaded.');
	}

	async openMainView(): Promise<void> {
		const existing = this.app.workspace.getLeavesOfType({{PREFIX}}_MAIN_VIEW_TYPE);
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]!);
			return;
		}
		const leaf = this.app.workspace.getLeaf('tab');
		await leaf.setViewState({ type: {{PREFIX}}_MAIN_VIEW_TYPE, active: true });
		this.app.workspace.revealLeaf(leaf);
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<{{Nazwa}}Settings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
```

W `main.ts` trzymamy tylko koordynację: tworzenie serwisów (`new AreaManager(this)` itd.), rejestrację widoków/komend/eventów (`registerEvent(this.app.vault.on('modify', ...))`) oraz otwieranie widoków. Logika węzłów idzie do `services/`, UI do `views/` i `areas/`.

### `src/views/{{Nazwa}}MainView.ts`

Widoki rozszerzają `ItemView`, używają `setState/getState` do zapisu stanu (np. `areaId`) i budują DOM przez `createEl`:

```ts
import { ItemView, WorkspaceLeaf } from 'obsidian';
import type {{Nazwa}}Plugin from '../main';
import { {{PREFIX}}_MAIN_VIEW_TYPE } from '../constants';

export class {{Nazwa}}MainView extends ItemView {
	plugin: {{Nazwa}}Plugin;
	areaId: string = 'home';

	constructor(leaf: WorkspaceLeaf, plugin: {{Nazwa}}Plugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string { return {{PREFIX}}_MAIN_VIEW_TYPE; }
	getDisplayText(): string { return '{{Nazwa}}'; }

	async onOpen(): Promise<void> {
		const root = this.contentEl.createDiv({ cls: '{{id}}-root' });
		root.createEl('h2', { text: '{{Nazwa}}' });
	}

	async onClose(): Promise<void> { /* sprzątanie listenerów */ }

	async setState(state: any, result: any): Promise<void> {
		if (state?.areaId) this.areaId = state.areaId as string;
		await super.setState(state, result);
	}

	getState(): any {
		return { ...super.getState(), areaId: this.areaId };
	}
}
```

Uwaga: w tekstach widoków nie używamy `innerHTML`. `setText`/`createEl` są bezpieczne i zgodne z regułami projektu.

### `src/styles.css`

To jedyne źródło CSS. Esbuild kopiuje je do `styles.css` w root, a stamtąd do vaultu. Style wtyczki prefiksuj klasą głównego kontenera, np. `.{{id}}-root { ... }`, żeby nie kolidować z motywami.

## 5. Testy

`package.json` ma:

```json
"test": "node --test --import tsx"
```

`node --test` sam znajduje pliki `*.test.ts` w `tests/`; `tsx` pozwala uruchamiać TypeScript bez osobnego buildu.

Przykład `tests/example.test.ts`:

```ts
import assert from 'node:assert/strict';
import test from 'node:test';

test('przykładowe sprawdzenie', () => {
	assert.equal(1 + 1, 2);
});
```

Uruchomienie: `npm test`.

Testy nie importują `obsidian` bezpośrednio — wydziel logikę do czystych funkcji w `services/`, które łatwo przetestować, albo mockuj moduł.

## 6. Codzienny workflow

| Komenda        | Co robi                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `npm run dev`  | esbuild w trybie watch; inline sourcemap; copy plików do vaultu          |
| `npm run build`| `tsc -noEmit -skipLibCheck` + zminifikowany `main.js`, bez sourcemap, koniec procesu |
| `npm test`     | testy `node:test` przez `tsx`                                           |
| `npm run lint` | (opcjonalnie) eslint — wymaga doinstalowania i konfiguracji             |

Po zmianie `main.js`: przeładuj wtyczkę w Obsidian (wyłącz/włącz lub przeładuj aplikację).
Po zmianie CSS: przeładuj aplikację — Obsidian czyta `styles.css` przy starcie.

Kolejność pracy przy nowym obszarze:

1. Dodaj typ domenowy w `src/models/`.
2. Dodaj serwis w `src/services/` (logika, stan, czytanie plików).
3. Dodaj `src/areas/<obszar>/` z widokami/boardem tego obszaru.
4. Jeśli to część globalnej powłoki — `src/layout/`; jeśli współdzielony widok — `src/views/`.
5. Zarejestruj widok i komendę w `src/main.ts`, stałe w `src/constants.ts`.
6. `npm run dev` → sprawdź w vaultcie → `npm run build` przed release'em.

## 7. Checklista przed pierwszym uruchomieniem

- [ ] `git init`, `npm init -y`, `npm install`.
- [ ] `package.json` z `type: module`, skryptami `dev`/`build`/`test`.
- [ ] `tsconfig.json` bez `jsx`, z `include: ["src/**/*.ts"]`.
- [ ] `manifest.json` — `id` zgodny z folderem w `.obsidian/plugins/`.
- [ ] `esbuild.config.mjs` — poprawiony `VAULT_DIR`, banner z repo URL.
- [ ] `src/main.ts`, `src/settings.ts`, `src/constants.ts`, `src/styles.css`.
- [ ] Katalogi `src/models/`, `src/services/`, `src/layout/`, `src/areas/`, `src/views/`, `tests/`.
- [ ] `.gitignore` — `main.js`, `*.map`, `node_modules`, `data.json`.
- [ ] `npm run dev` — w konsoli `[esbuild] Synced ... to vault!`.
- [ ] W Obsidian: włącz wtyczkę, otwórz widok przez ribbon/komendę.
- [ ] Brak JSX/TSX i assetów — graphify zostaje na później.
