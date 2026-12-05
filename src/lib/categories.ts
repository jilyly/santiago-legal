import type { TKey } from '../i18n';

export const CATEGORIES = [
  'plastic',
  'cans_metal',
  'glass',
  'paper_cardboard',
  'cigarettes',
  'food_packaging',
  'mixed',
  'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_KEYS: Record<Category, TKey> = {
  plastic: 'catPlastic',
  cans_metal: 'catCans',
  glass: 'catGlass',
  paper_cardboard: 'catPaper',
  cigarettes: 'catCigarettes',
  food_packaging: 'catFood',
  mixed: 'catMixed',
  other: 'catOther',
};