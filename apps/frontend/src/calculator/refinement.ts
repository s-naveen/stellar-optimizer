/** By their English names, the engine's `KQM_REFINED_FREE` (this page's script imports none of ours) */
const REFINED_FREE: readonly string[] = ['Exaiphanes Blade']

/** Until the player picks another: 5 for the weapons players have many of or refine for free */
export const usualRefinement = ({
  name,
  rarity,
}: {
  name: string
  rarity: number
}) => (rarity === 5 && !REFINED_FREE.includes(name) ? 1 : 5)
