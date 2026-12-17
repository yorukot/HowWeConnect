import type { Attachment } from 'svelte/attachments';

/** Marks a list with `data-more` while something follows past its end, and with `data-past` while something is above. */
export const fade: Attachment<HTMLElement> = (list) => {
	const measure = () => {
		const down = list.scrollHeight - list.clientHeight - list.scrollTop;
		const right = list.scrollWidth - list.clientWidth - list.scrollLeft;
		list.toggleAttribute('data-more', Math.max(down, right) > 6);
		list.toggleAttribute('data-past', list.scrollTop > 6);
	};
	const size = new ResizeObserver(measure);
	const content = new MutationObserver(measure);
	size.observe(list);
	content.observe(list, { childList: true, subtree: true });
	list.addEventListener('scroll', measure, { passive: true });
	measure();
	return () => {
		size.disconnect();
		content.disconnect();
		list.removeEventListener('scroll', measure);
	};
};
