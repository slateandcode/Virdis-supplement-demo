/**
 * bottle.js — procedural placeholder jar + ingredient meshes.
 *
 * Premium dark direction: a squat, wide, glossy near-black jar with a huge
 * lowercase wordmark wrapped around the body (letters oversize the band and
 * crop top/bottom, like the reference), and a metallic-feel cap. At rest the
 * whole rig leans top-to-the-viewer's-RIGHT (REST_TILT_Z, applied by the
 * choreography / static fallback — never baked into the group here).
 *
 * The rig is grouped so the cap is its OWN object and can unscrew + lift:
 *
 *   group                      ← root (idle float/tilt/spin applied here)
 *    ├ bodyGroup               ← jar + wrapped wordmark band (static during explode)
 *    ├ lidGroup                ← cap; pivot at the neck base so it spins/tips as it lifts
 *    └ ingredientsGroup        ← capsule / sphere / tablet meshes
 *
 * ── GLB SWAP PATH ───────────────────────────────────────────────────────────
 * When the real AI-generated bottle.glb arrives, call loadBottleGLB(url, …).
 * The model is expected to expose these named nodes:
 *     'Body'  → main jar mesh          → goes into bodyGroup
 *     'Lid'   → cap mesh (separate)    → goes into lidGroup (pivoted at neck)
 * Ingredient meshes stay procedural unless the GLB also ships 'Ingredient_0..n'.
 * The choreography only needs { lidGroup, ingredientMeshes }, so nothing else
 * changes downstream.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* Lathe geometries duplicate the seam column (phi 0 / 2π), which leaves a
   visible specular crease down the front once the material is glossy. The
   jar/cap use no textures, so we can drop UVs, weld the seam and recompute
   smooth normals across it. */
function weldLathe(geo) {
  geo.deleteAttribute('uv');
  const welded = mergeVertices(geo);
  welded.computeVertexNormals();
  return welded;
}

const REST_LID_Y = 1.23; // lid pivot / resting height (neck base)
const NECK_TOP_Y = 1.54;
const CLUSTER = new THREE.Vector3(0, 0.55, 0); // ingredients start clustered here

/** Rest tilt for the whole rig: negative z-rotation leans the top to the
 *  viewer's RIGHT (camera looks down -z). Owned by choreography state. */
export const REST_TILT_Z = -0.16;

const COLORS = {
  jar: 0x101713, // near-black green — glossy jar body
  cap: 0x0c0f0d, // even darker metallic cap
  green300: 0x4d7a64,
  sage: 0x8fa99b,
  mint: 0xa8d5bc,
  bone: 0xf4f1ea,
  boneBright: 0xfaf8f3,
  clay: 0xc9b79c,
};

/**
 * Responsive framing for the whole rig. On portrait / narrow viewports the
 * jar is scaled down and lifted so the lower band stays clear for the hero
 * copy. Used by both the choreography and the static fallback so framing is
 * consistent.
 */
export function framingFor(width, height) {
  const a = width / height;
  if (a < 0.7) return { scale: 0.48, baseY: 0.5 }; // tall phones
  if (a < 1.0) return { scale: 0.68, baseY: 0.45 }; // portrait tablet / small
  return { scale: 1, baseY: -0.05 }; // desktop / landscape (squat jar sits lower)
}

/* Smooth lathe profile for the jar (radius, height). Taller than wide
   (~1.4 : 1) so it reads as a premium supplement jar, not a squat pot.
   Rounded base bevel → straight body → soft shoulder → short neck.
   Total height ≈ 2.98, max radius 1.05. */
function jarProfile() {
  const pts = [
    [0.0, -1.45],
    [0.52, -1.45],
    [0.8, -1.44],
    [0.94, -1.4], // rounded base bevel
    [1.01, -1.3],
    [1.045, -1.16],
    [1.05, -0.8],
    [1.05, 0.62], // straight body
    [1.03, 0.8],
    [0.97, 0.95], // shoulder begins
    [0.86, 1.07],
    [0.74, 1.15],
    [0.64, 1.19],
    [0.6, 1.23],
    [0.585, 1.31], // neck
    [0.585, 1.47],
    [0.56, 1.52],
    [0.0, 1.53],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}

/* Canvas-drawn wrapped wordmark: huge lowercase letters that overflow the
   band vertically (cropping top/bottom — the reference's oversize effect).
   The word spans ~75% of the canvas width ≈ 270° of the cylinder wrap.
   Gradient is authored slightly over-saturated: ACES pulls it back. */
function makeWordmarkTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 640;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  const word = 'viridis';
  ctx.font = '400 600px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Fit the word to x 256→1792 by scaling horizontally only — keeps the
  // vertical overflow (crop) while guaranteeing the 270° span at any font
  // metric. Slight negative tracking is applied via per-glyph advance.
  const tracking = -0.015 * 600;
  const widths = [...word].map((ch) => ctx.measureText(ch).width + tracking);
  const natural = widths.reduce((a, b) => a + b, 0) - tracking;
  const targetW = 1792 - 256;
  const sx = targetW / natural;

  const grad = ctx.createLinearGradient(0, 40, 0, 600);
  grad.addColorStop(0, '#cfe0d4');
  grad.addColorStop(0.5, '#7fb897');
  grad.addColorStop(1, '#47604f');
  ctx.fillStyle = grad;

  ctx.save();
  ctx.translate(256, 320);
  ctx.scale(sx, 1);
  let x = 0;
  for (let i = 0; i < word.length; i++) {
    ctx.fillText(word[i], x, 0);
    x += widths[i];
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* Grounding on a dark stage: a tight dark contact ellipse (occlusion) plus a
   wide additive mint halo (glow pool) instead of the old light-page shadow. */
function makeShadowPlane() {
  const groundGroup = new THREE.Group();

  const radial = (stops) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(0,0,0,0.55)'],
        [0.45, 'rgba(0,0,0,0.3)'],
        [0.75, 'rgba(0,0,0,0.07)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.2),
    new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(168,213,188,0.14)'],
        [0.5, 'rgba(168,213,188,0.05)'],
        [1, 'rgba(168,213,188,0)'],
      ]),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );

  [contact, glow].forEach((m) => {
    m.rotation.x = -Math.PI / 2;
    m.position.y = -1.46;
    // Squash along depth so the pool reads as an ellipse under a standing jar.
    m.scale.set(1.25, 0.92, 1);
  });
  groundGroup.add(glow, contact);
  return groundGroup;
}

function buildBodyGroup() {
  const bodyGroup = new THREE.Group();

  // Glossy near-black jar: a touch of metalness + heavy clearcoat so the dual
  // rim lights and IBL speculars carve it out of the dark page while the body
  // itself stays deep and dark (env intensity restrained on purpose).
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.jar,
    metalness: 0.15,
    roughness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.9,
    ior: 1.5,
    reflectivity: 0.6,
    sheen: 0.25,
    sheenColor: new THREE.Color(COLORS.mint),
    sheenRoughness: 0.5,
  });
  const bodyGeo = weldLathe(new THREE.LatheGeometry(jarProfile(), 128));
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'Body';

  // Dark underside cap: the lathe's flat bottom catches the env floor and
  // flashes bright when the jar lifts past the camera on release. A near-black
  // disc just below it keeps the underside quiet during the exit.
  const bottomDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.94, 64),
    new THREE.MeshStandardMaterial({
      color: COLORS.cap,
      roughness: 0.7,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  bottomDisc.rotation.x = Math.PI / 2;
  bottomDisc.position.y = -1.451;

  // Wrapped wordmark band, a hair proud of the 1.05 body (no z-fighting).
  // Open-ended cylinder; transparent canvas so the jar shows between letters.
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(1.056, 1.056, 1.5, 128, 1, true),
    new THREE.MeshStandardMaterial({
      map: makeWordmarkTexture(),
      transparent: true,
      roughness: 0.5,
      metalness: 0.15,
      side: THREE.FrontSide,
    })
  );
  band.position.y = -0.2;
  // Center the word on the front face (texture u=0.5 sits at -z by default).
  band.rotation.y = Math.PI;

  bodyGroup.add(bodyMesh, bottomDisc, band);
  return { bodyGroup, bodyMesh };
}

/* Cap profile (radius, height) — metallic cap: knurled wall, soft rolled
   top. Radius ~0.615, height ~0.36; covers the 0.585 neck. */
function capProfile() {
  const pts = [
    [0.0, 0.0],
    [0.56, 0.0],
    [0.6, 0.02],
    [0.615, 0.06],
    [0.615, 0.26],
    [0.6, 0.31],
    [0.545, 0.34], // top edge roll
    [0.42, 0.355],
    [0.0, 0.36],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}

function buildLidGroup() {
  const lidGroup = new THREE.Group();
  lidGroup.position.y = REST_LID_Y; // pivot at neck base

  const capMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.cap,
    metalness: 0.5,
    roughness: 0.28,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.0,
  });

  const capGeo = weldLathe(new THREE.LatheGeometry(capProfile(), 128));
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.name = 'Lid';

  // Knurled grip: a ring of fine ribs around the cap wall. One InstancedMesh
  // keeps it to a single draw call even at 56 ribs.
  const gripMat = new THREE.MeshStandardMaterial({
    color: COLORS.cap,
    metalness: 0.5,
    roughness: 0.4,
  });
  const ribGeo = new THREE.BoxGeometry(0.012, 0.24, 0.03);
  const RIBS = 56;
  const grip = new THREE.InstancedMesh(ribGeo, gripMat, RIBS);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < RIBS; i++) {
    const a = (i / RIBS) * Math.PI * 2;
    pos.set(Math.cos(a) * 0.61, 0.14, Math.sin(a) * 0.61);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
    m4.compose(pos, q, one);
    grip.setMatrixAt(i, m4);
  }
  grip.instanceMatrix.needsUpdate = true;

  // Fine top inset ring for a machined look.
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.01, 10, 96), capMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.345;

  lidGroup.add(cap, grip, topRing);
  return lidGroup;
}

/* 50/50 two-tone gel-capsule texture. CapsuleGeometry is lathe-based, so uv.v
   runs along the profile (bottom dome → body → top dome) and a hard split at
   v = 0.5 lands exactly on the capsule's mid-body — the classic two-half look.
   flipY means canvas y=0 is v=1, so the first fill is the TOP half. */
function twoToneTexture(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 64, 4, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter; // crisp seam between the halves
  return tex;
}

/* Two-half capsule colourways (top / bottom), reference-style: deep green
   against mint/bone so the pills read branded, not generic white. */
const CAPSULE_DUOS = [
  ['#14271e', '#a8d5bc'], // deep green / mint — the hero pairing
  ['#eef2ec', '#4d7a64'], // bone / green
  ['#a8d5bc', '#eef2ec'], // mint / bone
  ['#14271e', '#c9b79c'], // deep green / clay
];
const SOLID_COLORS = [COLORS.mint, COLORS.clay, COLORS.boneBright, COLORS.green300];

function makeIngredientMesh(i) {
  const shape = i % 3; // 0 capsule, 1 sphere, 2 tablet
  const solid = SOLID_COLORS[i % SOLID_COLORS.length];

  let geo;
  let mat;
  if (shape === 0) {
    const duo = CAPSULE_DUOS[Math.floor(i / 3) % CAPSULE_DUOS.length];
    geo = new THREE.CapsuleGeometry(0.12, 0.24, 8, 16);
    mat = new THREE.MeshPhysicalMaterial({
      map: twoToneTexture(duo[0], duo[1]),
      roughness: 0.3,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      metalness: 0,
    });
  } else if (shape === 1) {
    geo = new THREE.SphereGeometry(0.15, 28, 28);
    mat = new THREE.MeshPhysicalMaterial({
      color: solid,
      roughness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2,
      metalness: 0,
    });
  } else {
    geo = new THREE.CylinderGeometry(0.16, 0.16, 0.09, 28);
    mat = new THREE.MeshStandardMaterial({
      color: solid,
      roughness: 0.6,
      metalness: 0,
    });
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `Ingredient_${i}`;
  return mesh;
}

/* Ambient hero pieces: a handful of supplements laid out around the jar and
   the ghost type at rest (the reference look — pills floating at varying
   depths). World-space, added to the SCENE (not the bottle group) so the
   small resting jar doesn't scale them down. The choreography floats them
   idly and disperses them during the approach (phase B). */
const HERO_LAYOUT = [
  { shape: 0, base: [-3.2, 1.55, -0.8], s: 1.5 },
  { shape: 0, base: [2.95, 1.8, -1.4], s: 1.2 },
  { shape: 1, base: [-3.55, -0.85, 0.2], s: 1.3 },
  { shape: 0, base: [3.3, -1.25, 0.4], s: 1.6 },
  { shape: 2, base: [2.1, 2.0, -2.4], s: 1.2 },
  { shape: 2, base: [-2.3, -1.95, 0.65], s: 1.4 },
];

function buildHeroPieces() {
  const heroPiecesGroup = new THREE.Group();
  const heroPieces = [];

  HERO_LAYOUT.forEach((p, i) => {
    // Reuse the ingredient shapes/colourways: shape index picks the geometry
    // (0 capsule, 1 sphere, 2 tablet), i staggers duo/solid colours.
    const mesh = makeIngredientMesh(p.shape + i * 3);
    mesh.name = `HeroPiece_${i}`;
    mesh.userData.base = new THREE.Vector3(...p.base);
    mesh.userData.pos = mesh.userData.base.clone();
    mesh.userData.baseScale = p.s;
    mesh.userData.bobPhase = i * 1.7;
    mesh.userData.spin = 0.12 + (i % 3) * 0.05;
    mesh.position.copy(mesh.userData.pos);
    mesh.scale.setScalar(p.s);
    mesh.rotation.set(i * 0.9, i * 1.3, i * 0.5);
    heroPiecesGroup.add(mesh);
    heroPieces.push(mesh);
  });

  // Responsive layout: pull the spread in on narrow viewports.
  function layoutHeroPieces(sx, sy) {
    heroPieces.forEach((mesh) => {
      const b = mesh.userData.base;
      mesh.userData.pos.set(b.x * sx, b.y * sy, b.z);
      mesh.position.copy(mesh.userData.pos);
    });
  }

  return { heroPiecesGroup, heroPieces, layoutHeroPieces };
}

function buildIngredients(ingredients) {
  const ingredientsGroup = new THREE.Group();
  const ingredientMeshes = [];

  ingredients.forEach((data, i) => {
    const mesh = makeIngredientMesh(i);

    // Start clustered inside the jar, hidden (scale ≈ 0).
    mesh.position.copy(CLUSTER).add(
      new THREE.Vector3(
        (Math.random() - 0.5) * 0.18,
        (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.18
      )
    );
    mesh.scale.setScalar(0.0001);
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );

    // Settle target + a resting tilt for the exploded-diagram look.
    mesh.userData.anchor = new THREE.Vector3(
      data.anchorPoint.x,
      data.anchorPoint.y,
      data.anchorPoint.z
    );
    mesh.userData.restRotation = new THREE.Euler(
      (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 1.6,
      (Math.random() - 0.5) * 0.6
    );

    ingredientsGroup.add(mesh);
    ingredientMeshes.push(mesh);
  });

  return { ingredientsGroup, ingredientMeshes };
}

/**
 * Build the procedural placeholder rig.
 * @param {{ingredients: Array}} opts
 */
export function createBottle({ ingredients }) {
  const group = new THREE.Group();

  const { bodyGroup, bodyMesh } = buildBodyGroup();
  const lidGroup = buildLidGroup();
  const { ingredientsGroup, ingredientMeshes } = buildIngredients(ingredients);
  const { heroPiecesGroup, heroPieces, layoutHeroPieces } = buildHeroPieces();
  const shadow = makeShadowPlane();

  group.add(shadow, bodyGroup, lidGroup, ingredientsGroup);

  return {
    group,
    bodyGroup,
    bodyMesh,
    lidGroup,
    ingredientsGroup,
    ingredientMeshes,
    heroPiecesGroup, // world-space; caller adds it to the scene directly
    heroPieces,
    layoutHeroPieces,
    restLidY: REST_LID_Y,
    neckTopY: NECK_TOP_Y,
    clusterPoint: CLUSTER.clone(),
    isPlaceholder: true,
  };
}

/**
 * Future GLB swap. Loads the real model, wires the named Body/Lid nodes into
 * the same rig shape, and reuses procedural ingredient meshes. Not used in the
 * prototype (no model shipped) but kept ready and documented.
 */
export async function loadBottleGLB(url, ingredients) {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
  loader.setDRACOLoader(draco);

  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const lidGroup = new THREE.Group();
  lidGroup.position.y = REST_LID_Y;

  const bodyMesh = root.getObjectByName('Body');
  const lidMesh = root.getObjectByName('Lid');
  if (bodyMesh) bodyGroup.add(bodyMesh);
  if (lidMesh) {
    lidMesh.position.y -= REST_LID_Y; // re-pivot the cap to the neck base
    lidGroup.add(lidMesh);
  }

  const { ingredientsGroup, ingredientMeshes } = buildIngredients(ingredients);
  const { heroPiecesGroup, heroPieces, layoutHeroPieces } = buildHeroPieces();
  group.add(makeShadowPlane(), bodyGroup, lidGroup, ingredientsGroup);

  return {
    group,
    bodyGroup,
    bodyMesh,
    lidGroup,
    ingredientsGroup,
    ingredientMeshes,
    heroPiecesGroup,
    heroPieces,
    layoutHeroPieces,
    restLidY: REST_LID_Y,
    neckTopY: NECK_TOP_Y,
    clusterPoint: CLUSTER.clone(),
    isPlaceholder: false,
  };
}
