import { Color } from 'three';

/** Every colour the visualisation uses. The interface reads the same values from CSS. */
export const PALETTE = {
	paper: '#f6f5f1',
	ink: '#171918',
	land: '#dfe1d8',
	high: '#eceae0',
	ice: '#f4f4f1',
	shallow: '#e0e9ed',
	deep: '#b9c9d5',
	coast: '#5f6f75',
	grid: '#7c8f9a',
	haze: '#e9eff2',
	data: '#2454e6',
	violet: '#7257d5',
	accent: '#eb693d',
	steel: '#4a4f54'
} as const;

export const color = (key: keyof typeof PALETTE) => new Color(PALETTE[key]);
