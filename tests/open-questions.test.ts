import test from 'node:test';
import assert from 'node:assert/strict';

import {
	collectOpenQuestions,
	computeLegendSummary,
	computeSupersededMap,
	buildDecisionGraphLayers,
	findDecisionDependencyCycles,
	findDecisionById,
	migrateUnlockValues,
	parseDecisionIdList,
	resolveUnlockTarget,
} from '../src/services/openQuestionsLogic.ts';
import type { Arc } from '../src/models/Arc.ts';
import type { Beat } from '../src/models/Beat.ts';
import type { Character } from '../src/models/Character.ts';
import type { Decision } from '../src/models/Decision.ts';
import type { Secret } from '../src/models/Secret.ts';

test('findDecisionById oraz computeSupersededMap obsługują 16 vs 16.0 i listę Zastępuje', () => {
	const decisions: Decision[] = [
		{
			filePath: 'D/16.0.md',
			id: '16.0',
			pytanie: 'Stara',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: [],
		},
		{
			filePath: 'D/18.0.md',
			id: '18.0',
			pytanie: 'Nowa',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: ['16'],
		},
		{
			filePath: 'D/34.md',
			id: '34',
			pytanie: 'Stara 34',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: [],
		},
		{
			filePath: 'D/35.md',
			id: '35',
			pytanie: 'Stara 35',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: [],
		},
		{
			filePath: 'D/42.md',
			id: '42',
			pytanie: 'Nowa 42',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: ['34', '35'],
		},
	];

	assert.equal(findDecisionById(decisions, '#16')?.id, '16.0');
	const sup = computeSupersededMap(decisions);
	assert.deepEqual(sup.get('16.0'), ['18.0']);
	assert.deepEqual(sup.get('34'), ['42']);
	assert.deepEqual(sup.get('35'), ['42']);
});

test('resolveUnlockTarget odróżnia ID decyzji, beaty, zakładki i etykiety', () => {
	const decisions: Decision[] = [{
		filePath: 'D/1.0.md',
		id: '1.0',
		pytanie: 'Kim jest Vaelthar?',
		zalezyOd: [],
		odblokowuje: [],
		status: 'rozstrzygniete',
		zastepuje: [],
	}];
	const beats: Beat[] = [{
		filePath: 'B/04.md',
		name: '0.01 The Hook',
		act: 1,
		order: 4,
		stan: 'prop',
		sekretZasiew: [],
		sekretCzesciowo: [],
		sekretPelne: [],
		sekretPodwazenie: [],
		cells: {},
		entryStatuses: {},
	}];

	assert.equal(resolveUnlockTarget('1.0', { decisions, beats }).kind, 'decision');
	assert.equal(resolveUnlockTarget('Hook', { decisions, beats }).kind, 'beat');
	assert.equal(resolveUnlockTarget('Obsada', { decisions, beats }).kind, 'tab');
	assert.equal(resolveUnlockTarget('świat', { decisions, beats }).kind, 'text');
});

test('computeLegendSummary i collectOpenQuestions agregują dane ze wszystkich klas', () => {
	const arcs: Arc[] = [{
		filePath: 'A/Merharin.md',
		id: 'merharin',
		nazwa: 'Łuk Merharina',
		kolor: '#c9a24a',
		columnOrder: 1,
		podkolumny: ['Rana', 'Izolacja'],
		stan: 'zatw',
		definitions: {},
		aspektyStan: { Rana: 'PEWNE', Izolacja: 'ROBOCZE' },
		uwagi: { Izolacja: '[?] Skąd izolacja?' },
	}];
	const beats: Beat[] = [{
		filePath: 'B/04.md',
		name: '0.01 The Hook',
		act: 1,
		order: 4,
		stan: 'prop',
		status: 'CZĘŚCIOWO',
		sekretZasiew: [],
		sekretCzesciowo: [],
		sekretPelne: [],
		sekretPodwazenie: [],
		cells: {},
		entryStatuses: {},
		extraFields: { DoWymyslenia: '[?] Imię kapitana' },
	}];
	const characters: Character[] = [{
		filePath: 'P/Torven.md',
		id: 'torven',
		name: 'Torven',
		statusZrodla: 'czesciowo',
		doWymyslenia: '[?] Kiedy go poznajemy?',
		roleWLukach: {},
	}];
	const secrets: Secret[] = [{
		filePath: 'S/S8.md',
		id: 'S8',
		tytul: 'Odsłona 5',
		prawda: '',
		ktoWie: [],
		twist: false,
		zasiewWymagany: true,
		statusZrodla: 'puste',
	}];
	const decisions: Decision[] = [
		{
			filePath: 'D/1.md',
			id: '1',
			pytanie: 'Otwarta gotowa',
			zalezyOd: [],
			odblokowuje: [],
			status: 'otwarte',
			zastepuje: [],
		},
		{
			filePath: 'D/2.md',
			id: '2',
			pytanie: 'Otwarta zablokowana',
			zalezyOd: ['1'],
			odblokowuje: [],
			status: 'otwarte',
			zastepuje: [],
		},
	];

	const summary = computeLegendSummary({ arcs, beats, characters, secrets, decisions });
	assert.equal(summary.arcs.pewne, 1);
	assert.equal(summary.arcs.robocze, 1);
	assert.equal(summary.beats.czesciowo, 1);
	assert.equal(summary.characters.czesciowo, 1);
	assert.equal(summary.secrets.puste, 1);
	assert.equal(summary.decisions.readyToDecide, 1);
	assert.equal(summary.decisions.blocked, 1);

	const questions = collectOpenQuestions({ arcs, beats, characters, secrets, decisions });
	assert.equal(questions.length, 6);
	assert.equal(questions.filter(q => q.kind === 'beat').length, 1);
	assert.equal(questions.filter(q => q.kind === 'arc').length, 1);
	assert.equal(questions.filter(q => q.kind === 'character').length, 1);
	assert.equal(questions.filter(q => q.kind === 'secret').length, 1);
	assert.equal(questions.filter(q => q.kind === 'decision' && q.blocked).length, 1);
});

test('importowane zależności dzielą listy, a migracja Odblokowuje zachowuje opis', () => {
	assert.deepEqual(parseDecisionIdList(['1, 3', 'D12; #16']), ['1', '3', 'D12', '#16']);
	assert.deepEqual(
		migrateUnlockValues(['Decyzja #12 odblokowuje Oś beatów', 'D13']),
		{ ids: ['12', 'D13'], description: 'Decyzja odblokowuje Oś beatów' },
	);
});

test('graf decyzji grupuje poziomy zależności, a cykle są wykrywane', () => {
	const decisions: Decision[] = [
		{
			filePath: 'D/1.md',
			id: '1',
			pytanie: 'Korzeń',
			zalezyOd: [],
			odblokowuje: [],
			status: 'rozstrzygniete',
			zastepuje: [],
		},
		{
			filePath: 'D/2.md',
			id: '2',
			pytanie: 'Następna',
			zalezyOd: ['1'],
			odblokowuje: [],
			status: 'otwarte',
			zastepuje: [],
		},
		{
			filePath: 'D/3.md',
			id: '3',
			pytanie: 'Kolejna',
			zalezyOd: ['2'],
			odblokowuje: [],
			status: 'otwarte',
			zastepuje: [],
		},
	];
	assert.deepEqual(buildDecisionGraphLayers(decisions).map(layer => layer.decisions.map(item => item.id)), [
		['1'],
		['2'],
		['3'],
	]);
	assert.deepEqual(findDecisionDependencyCycles(decisions), []);

	decisions[0]!.zalezyOd = ['3'];
	const cycles = findDecisionDependencyCycles(decisions);
	assert.deepEqual(cycles, [['1', '3', '2', '1']]);
	assert.equal(buildDecisionGraphLayers(decisions).at(-1)?.label, 'Cykl lub brak zależności');
});
