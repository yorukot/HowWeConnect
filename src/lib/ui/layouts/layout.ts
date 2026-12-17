/** Where a cue sits in the text column, and how it is set. */
export interface Layout {
	row: number;
	/** `title`: the last words of the tour, in the size of the opening's figure. */
	figure?: 'large' | 'medium' | 'title';
	/** A long figure and its unit that must fit beside the picture on one line. */
	wide?: boolean;
	/** The words change while they are on show, such as the time of the visitor's journey. */
	live?: boolean;
	/** A figure that may take more than one line. */
	wrap?: boolean;
	/** Rows it covers, where it takes the place of shorter lines above one another. */
	span?: number;
}
