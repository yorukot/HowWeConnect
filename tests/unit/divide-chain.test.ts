/**
 * The end of the tour as a whole: Part 08 (the digital divide), Part 09 (the shape of the Internet) and
 * the ending, seven scenes written apart and played as one. Each step begins exactly where the step
 * before it ends, from the last picture of Part 07 to the last picture of the tour.
 */
import { describe, expect, it } from 'vitest';
import { DIVIDE, FINALE, NETWORKS } from '#lib/tour/divide.ts';
import { CHAPTERS } from '#lib/tour/sequence.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { expectSame } from '../support/divide-steps';

const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];

const LAST = [...DIVIDE, ...NETWORKS, ...FINALE];

describe('the digital divide, the shape of the Internet and the ending', () => {
	it('end the tour as three parts: people first, then networks, then the ending', () => {
		const at = SEQUENCE.findIndex((s) => s.id === DIVIDE[0]!.id);
		expect(SEQUENCE.slice(at).map((s) => s.id)).toEqual(LAST.map((s) => s.id));
		expect(CHAPTERS.slice(-3).map((c) => [c.id, c.count])).toEqual([
			['divide', DIVIDE.length],
			['networks', NETWORKS.length],
			['ending', FINALE.length]
		]);
		expect(DIVIDE.map((s) => s.id)).toContain('lastmile-humanity');
		expect(NETWORKS[0]!.id).toBe('shape-google');
	});
	it('begins each step where the one before it ends, Part 07 included, on every screen', () => {
		const at = SEQUENCE.findIndex((s) => s.id === DIVIDE[0]!.id);
		for (let i = at; i < SEQUENCE.length; i++) {
			const [before, step] = [SEQUENCE[i - 1]!, SEQUENCE[i]!];
			for (const frame of frames)
				expectSame(
					before.compose(before.duration, frame),
					step.compose(0, frame),
					`${before.id} → ${step.id} at ${frame.width}×${frame.height}`
				);
		}
	});
	it('loads the people of the world with every step, for a visitor who jumps in', () => {
		for (const step of LAST) expect(step.packs, step.id).toContain('divide-humanity');
	});
});
