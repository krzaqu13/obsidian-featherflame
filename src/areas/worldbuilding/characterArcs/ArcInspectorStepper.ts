import { formatAxisStateLabel, formatSignedAxisValue } from '../../../services/arcAxisLogic';

export interface ArcInspectorStepperOptions {
	value: number | undefined;
	onSetPosition: (value: number) => void;
	onClearPosition: () => void;
}

const STEP_VALUES = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;

function stepBackground(value: number): string | undefined {
	if (value === 0) return undefined;
	const abs = Math.abs(value);
	const alpha = 0.08 + abs * 0.035; // -1/+1 = 0.115 .. -5/+5 = 0.255
	return value < 0
		? `rgba(232, 169, 60, ${alpha.toFixed(3)})`
		: `rgba(92, 203, 143, ${alpha.toFixed(3)})`;
}

export function renderArcInspectorStepper(
	container: HTMLElement,
	opts: ArcInspectorStepperOptions,
): HTMLElement {
	const section = container.createDiv();

	const head = section.createDiv('ff-arc-stepper-head');
	head.createSpan({ cls: 'ff-arc-eyebrow', text: 'Pozycja na osi' });
	head.createSpan({
		cls: 'ff-arc-stepper-val',
		text: opts.value === undefined ? '—' : formatSignedAxisValue(opts.value),
	});
	head.createSpan({
		cls: 'ff-arc-stepper-state',
		text: formatAxisStateLabel(opts.value),
	});

	const row = section.createDiv('ff-arc-stepper-row');
	for (const val of STEP_VALUES) {
		const isSelected = opts.value === val;
		const isZero = val === 0;
		const label = formatSignedAxisValue(val);

		const btn = row.createEl('button', {
			cls: `ff-arc-step-btn${isZero ? ' is-zero' : ''}${isSelected ? ' is-selected' : ''}`,
			text: label,
			attr: {
				type: 'button',
				'aria-pressed': String(isSelected),
				title: isZero ? '0 — punkt zwrotny' : `Ustaw pozycję ${label}`,
			},
		});

		const bg = stepBackground(val);
		if (bg) btn.style.background = bg;

		btn.addEventListener('click', () => opts.onSetPosition(val));
	}

	const footer = section.createDiv('ff-arc-stepper-footer');
	footer.createSpan({ cls: 'ff-arc-stepper-lie', text: 'Kłamstwo' });

	const clearBtn = footer.createEl('button', {
		cls: 'ff-arc-stepper-clear',
		text: 'Wyczyść pozycję',
		attr: { type: 'button' },
	});
	clearBtn.disabled = opts.value === undefined;
	clearBtn.addEventListener('click', () => {
		if (opts.value !== undefined) opts.onClearPosition();
	});

	footer.createSpan({ cls: 'ff-arc-stepper-truth', text: 'Prawda' });

	return section;
}
