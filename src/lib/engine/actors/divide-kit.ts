/** What each drawing of Part 08 is given, and what it must do. */
import type { Scene } from 'three';
import type { Divide } from '../../divide/state';
import type { TierSpec } from '../quality';
import type { Daylight } from '../shaders/space';
import type { View } from '../view';

export interface DivideKit {
	/** Things at the scale of the Earth and beyond. */
	far: Scene;
	/** Things at the scale of people and rooms. */
	near: Scene;
	spec: TierSpec;
	/** Asks for another frame, e.g. when something has finished loading. */
	onChange(): void;
}

export interface DivideActor {
	update(view: View, divide: Divide, light: Daylight | undefined, time: number, dt: number): void;
	/** The quality was changed. */
	setSpec?(spec: TierSpec): void;
	dispose(): void;
}

/** A drawing that draws nothing yet. */
export const nothing = (): DivideActor => ({ update() {}, dispose() {} });
