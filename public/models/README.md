# /public/models

**No GLB ships in the prototype.** The bottle is built procedurally in
[`src/three/bottle.js`](../../src/three/bottle.js) (`createBottle`).

## Swapping in the real model later

Drop the AI-generated `bottle.glb` here and call `loadBottleGLB('/models/bottle.glb', list)`
from `main.js` instead of `createBottle({ ingredients: list })`. The loader looks
for these named nodes:

| Node name | Becomes        | Notes                                   |
| --------- | -------------- | --------------------------------------- |
| `Body`    | `bodyGroup`    | main bottle mesh, stays put on explode  |
| `Lid`     | `lidGroup`     | cap; re-pivoted to the neck base so it tips as it lifts |

Ingredient meshes stay procedural unless the GLB also ships `Ingredient_0..n`.
Everything downstream (scroll choreography, connector projection) only needs
`{ lidGroup, ingredientMeshes }`, so nothing else changes.

`DRACOLoader` is already wired (Google CDN decoder) in case the GLB is
Draco-compressed.
