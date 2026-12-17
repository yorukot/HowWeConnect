import type { Catalog } from '../../types';
import { info } from './info';
import { narrative } from './narrative';
import { ui } from './ui';

export const zhHant: Catalog = { ui, narrative, info };
export default zhHant;
