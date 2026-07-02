/**
 * ingredients.js — single source of truth for the formula.
 *
 * Each entry drives BOTH the 3D scatter (anchorPoint = world-space settle
 * position around the bottle) and the DOM callout card. `side` decides which
 * way the callout card and its hairline connector reach out.
 *
 * Order matters: ingredientMeshes[i] ↔ callouts[i] ↔ connectorLines[i].
 * On small screens main.js renders only the first N (lower priority dropped).
 */
export const ingredients = [
  {
    name: 'Vitamin D3',
    dose: '2000 IU',
    blurb: 'Keeps your immune system and bones resilient.',
    side: 'left',
    anchorPoint: { x: -2.1, y: 1.3, z: 0.4 },
  },
  {
    name: 'Magnesium Glycinate',
    dose: '300 mg',
    blurb: 'Calms the nervous system so you recover overnight.',
    side: 'right',
    anchorPoint: { x: 2.2, y: 1.5, z: 0.2 },
  },
  {
    name: 'Ashwagandha',
    dose: '600 mg',
    blurb: 'Helps you stay level when the day gets stressful.',
    side: 'left',
    anchorPoint: { x: -2.55, y: 0.4, z: 0.55 },
  },
  {
    name: 'Zinc Bisglycinate',
    dose: '15 mg',
    blurb: 'Supports cell repair and a healthy metabolism.',
    side: 'right',
    anchorPoint: { x: 2.5, y: 0.55, z: 0.45 },
  },
  {
    name: 'B-Complex',
    dose: '50 mg',
    blurb: 'Gives you steady energy without the jitters.',
    side: 'left',
    anchorPoint: { x: -2.35, y: -0.55, z: 0.35 },
  },
  {
    name: 'Omega-3',
    dose: '1000 mg',
    blurb: 'Looks after your heart and brain over the long run.',
    side: 'right',
    anchorPoint: { x: 2.25, y: -0.45, z: 0.5 },
  },
  {
    name: 'Vitamin K2',
    dose: '120 µg',
    blurb: 'Sends calcium to your bones instead of your arteries.',
    side: 'left',
    anchorPoint: { x: -1.8, y: -1.45, z: 0.25 },
  },
  {
    name: 'L-Theanine',
    dose: '200 mg',
    blurb: 'Brings a focused calm that doesn’t end in a crash.',
    side: 'right',
    anchorPoint: { x: 1.9, y: -1.4, z: 0.35 },
  },
];

/* The quieter four that complete the "12 active compounds" claim. They don't
   get 3D pills or callouts — only the supplement-facts panel lists them. */
export const extraFacts = [
  { name: 'Vitamin C', dose: '90 mg' },
  { name: 'Iodine', dose: '150 µg' },
  { name: 'Selenium', dose: '55 µg' },
  { name: 'Boron', dose: '3 mg' },
];

export default ingredients;
