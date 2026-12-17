/** Canvas text uses the same locale-specific families and weights as the page. */
export function canvasFont(role: 'display' | 'label') {
	const style = getComputedStyle(document.documentElement);
	const family = style.getPropertyValue(role === 'display' ? '--serif' : '--sans').trim();
	const weight = role === 'display' ? style.getPropertyValue('--display-weight').trim() : '400';
	return (size: number) => `${weight} ${size}px ${family}`;
}
