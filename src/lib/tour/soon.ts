/** Parts that are being built are only seen when they are asked for: VITE_SOON=1. */
export const SOON: boolean = import.meta.env?.VITE_SOON === '1';
