/**
 * scene.js — renderer, scene, camera, lights, environment, resize.
 *
 * Dark-stage product lighting: on a near-black page the jar's silhouette is
 * carved by DUAL RIM lights + strong IBL speculars, not by diffuse. Soft IBL
 * from RoomEnvironment gives the clearcoat something to reflect; a restrained
 * key/fill keeps the shadow side from crushing. Transparent canvas (alpha) so
 * the ink page colour (and the ghost wordmark under the canvas) shows through.
 * One renderer, one camera — the render loop lives in main.js.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // 1.1 lifts speculars on the dark stage; past ~1.2 ACES desaturates the mint.
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();

  // ~35–45° FOV reads like product photography (low distortion).
  // Rest position mirrors CONFIG.camera.rest in scroll-choreography.js.
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.1, 6.9);
  camera.lookAt(0, 0.1, 0);

  // ---- Image-based lighting (soft studio reflections) ----------------------
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  room.dispose(); // bake is synchronous — free the room's geometry/materials now
  scene.environment = envRT.texture; // reflections only — no background set

  // ---- Direct lights -------------------------------------------------------
  // Key: soft warm-neutral, front-right (diffuse matters less on a dark jar).
  const key = new THREE.DirectionalLight(0xfff0dd, 1.6);
  key.position.set(4.5, 5, 4);

  // Rim A: mint-white from back-left — the PRIMARY silhouette carve.
  const rimA = new THREE.DirectionalLight(0xbfe8d2, 2.6);
  rimA.position.set(-3.5, 2.5, -4.5);

  // Rim B: cool from back-right so both shoulders read against the ink bg.
  const rimB = new THREE.DirectionalLight(0xdfe9ff, 1.8);
  rimB.position.set(3.2, 1.2, -4.2);

  // Fill: faint mint, front-left — keeps the shadow side from crushing.
  const fill = new THREE.DirectionalLight(0x9db4a6, 0.35);
  fill.position.set(-5, 1, 3);

  const hemi = new THREE.HemisphereLight(0x2a3630, 0x05070a, 0.5);

  scene.add(key, rimA, rimB, fill, hemi);

  // ---- Sizing --------------------------------------------------------------
  let width = 1;
  let height = 1;

  function setSize(w, h) {
    width = Math.max(1, w);
    height = Math.max(1, h);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Cap DPR (2 desktop, 1.5 on small screens for fill-rate headroom).
    const cap = width < 760 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(width, height, false);
  }

  function render() {
    renderer.render(scene, camera);
  }

  function dispose() {
    envRT.texture.dispose();
    pmrem.dispose();
    renderer.dispose();
  }

  function getSize() {
    return { width, height };
  }

  return { renderer, scene, camera, setSize, render, dispose, getSize };
}
