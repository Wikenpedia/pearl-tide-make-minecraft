// The presentation layer: renderer, daylight, sky, sea, the island mesh, palm
// crowns, the pearl oyster and the pickaxe in the player's hand. Nothing here
// decides rules; it only draws the world it is handed.

import * as THREE from '../vendor/three.module.min.js';
import { COLORS } from './config.js';
import { buildAtlas } from './textures.js';
import { buildWorldGeometry } from './mesher.js';
import {
  createPalm, createShell, createCoral, createCrystalCluster, createOyster, createPearlMesh, createShrine,
} from './decor.js';

const WATER_VERT = /* glsl */`
uniform float uTime;
varying vec3 vWorld;
varying float vWave;
void main() {
  vec3 p = position;
  float w = sin(p.x * 0.22 + uTime * 1.15) * 0.10
          + sin(p.y * 0.31 - uTime * 0.85) * 0.07
          + sin((p.x + p.y) * 0.12 + uTime * 0.6) * 0.05;
  p.z += w;
  vWave = w;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const WATER_FRAG = /* glsl */`
uniform float uTime;
uniform float uGolden;
uniform vec3 uFogColor;
varying vec3 vWorld;
varying float vWave;
void main() {
  float bands = sin(vWorld.x * 0.33 + vWorld.z * 0.51 + uTime * 1.2)
              * sin(vWorld.x * 0.13 - vWorld.z * 0.27 - uTime * 0.8);
  vec3 shallow = vec3(0.26, 0.90, 0.87);
  vec3 deep = vec3(0.03, 0.62, 0.80);
  vec3 col = mix(deep, shallow, 0.52 + bands * 0.10 + vWave * 1.2);
  float sparkle = smoothstep(0.72, 0.98, bands * 0.5 + 0.5);
  col += sparkle * 0.13;
  vec3 gold = vec3(1.0, 0.71, 0.26);
  col = mix(col * 0.35 + vec3(0.62, 0.44, 0.16), gold * (0.90 + bands * 0.10), uGolden);
  float dist = distance(cameraPosition, vWorld);
  float fogF = smoothstep(60.0, 210.0, dist);
  col = mix(col, uFogColor, fogF);
  float alpha = 0.70 + sparkle * 0.08;
  alpha = mix(alpha, 0.94, uGolden);
  gl_FragColor = vec4(col, mix(alpha, 1.0, fogF * 0.85));
  #include <colorspace_fragment>
}
`;

export class Renderer {
  constructor(canvas, world) {
    this.world = world;
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe3f9ff);
    this.scene.fog = new THREE.Fog(0xe3f9ff, 130, 340);
    this.baseSky = new THREE.Color(0xe3f9ff);

    this.camera = new THREE.PerspectiveCamera(74, this.width / this.height, 0.08, 600);
    this.camera.position.set(24, 22, 46);

    this.clockTime = 0;
    this.handSwing = 0;
    this.cinematic = true;

    this.buildLights();
    this.buildSky();
    this.buildSea();
    this.buildIsland();
    this.buildScenery();
    this.buildHand();

    window.addEventListener('resize', () => this.resize());
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xeafcff, 0xb8c79a, 1.45);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff6dc, 1.75);
    sun.position.set(36, 58, 64);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 220;
    const s = 46;
    sun.shadow.camera.left = -s;
    sun.shadow.camera.right = s;
    sun.shadow.camera.top = s;
    sun.shadow.camera.bottom = -s;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.scene.add(sun.target);
    sun.target.position.set(56, 12, 56);
    this.sun = sun;
    this.focus = new THREE.Vector3(56, 12, 56);

    const fill = new THREE.DirectionalLight(0xbfeeff, 0.5);
    fill.position.set(-35, 26, -28);
    this.scene.add(fill);
  }

  buildSky() {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#3fb8ee');
    grad.addColorStop(0.34, '#6ed2f7');
    grad.addColorStop(0.62, '#b6ecfd');
    grad.addColorStop(0.78, '#e8fcff');
    grad.addColorStop(1, '#dcf6ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 8, 256);
    const skyTex = new THREE.CanvasTexture(canvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    // The golden dawn sky, used only for the win state.
    const goldCanvas = document.createElement('canvas');
    goldCanvas.width = 8;
    goldCanvas.height = 256;
    const goldCtx = goldCanvas.getContext('2d');
    const goldGrad = goldCtx.createLinearGradient(0, 0, 0, 256);
    goldGrad.addColorStop(0, '#ffab3d');
    goldGrad.addColorStop(0.30, '#ffc463');
    goldGrad.addColorStop(0.55, '#ffdd95');
    goldGrad.addColorStop(0.74, '#fff0c6');
    goldGrad.addColorStop(1, '#ffe8b4');
    goldCtx.fillStyle = goldGrad;
    goldCtx.fillRect(0, 0, 8, 256);
    this.goldenSkyTex = new THREE.CanvasTexture(goldCanvas);
    this.goldenSkyTex.colorSpace = THREE.SRGBColorSpace;
    this.baseSkyTex = skyTex;

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(360, 24, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    sky.renderOrder = -10;
    this.scene.add(sky);
    this.sky = sky;

    // A soft sun disc, so the daylight has a visible source.
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128;
    sunCanvas.height = 128;
    const sunCtx = sunCanvas.getContext('2d');
    const sunGrad = sunCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    sunGrad.addColorStop(0, 'rgba(255,255,245,1)');
    sunGrad.addColorStop(0.18, 'rgba(255,249,214,0.98)');
    sunGrad.addColorStop(0.45, 'rgba(255,232,160,0.35)');
    sunGrad.addColorStop(1, 'rgba(255,220,130,0)');
    sunCtx.fillStyle = sunGrad;
    sunCtx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(sunCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.sunSpriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const sunSprite = new THREE.Sprite(this.sunSpriteMat);
    sunSprite.position.set(320, 300, 150);
    sunSprite.scale.setScalar(95);
    this.scene.add(sunSprite);

    // Chunky voxel clouds, high above the sea and always sunlit on top.
    this.clouds = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf7fdff, fog: false });
    this.cloudMat = cloudMat;
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 7; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const box = new THREE.Mesh(cloudGeo, cloudMat);
        const w = 6 + rand() * 9;
        box.scale.set(w, 1.4 + rand() * 1.4, 4 + rand() * 7);
        box.position.set((p - puffs / 2) * 5 + rand() * 2.4, rand() * 1.6, rand() * 3.4);
        cloud.add(box);
      }
      cloud.position.set((rand() - 0.5) * 260, 72 + rand() * 26, (rand() - 0.5) * 260);
      this.clouds.add(cloud);
    }
    this.scene.add(this.clouds);
  }

  buildSea() {
    this.waterUniforms = {
      uTime: { value: 0 },
      uGolden: { value: 0 },
      uFogColor: { value: new THREE.Color(COLORS.fog) },
    };
    const geo = new THREE.PlaneGeometry(500, 500, 110, 110);
    const mat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.water = new THREE.Mesh(geo, mat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(56, 7, 56);
    this.water.renderOrder = 2;
    this.scene.add(this.water);

    // A big sandy floor under everything, so the horizon is sea, never void.
    this.floorMaterial = new THREE.MeshLambertMaterial({ color: 0xcdb37c });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), this.floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(56, 4.0, 56);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.seaFloor = floor;

    // Fresh water resting inside each rock pool.
    this.poolMeshes = [];
    for (const pool of this.world.pools) {
      const poolMesh = new THREE.Mesh(
        new THREE.CircleGeometry(pool.r - 0.5, 28),
        new THREE.MeshPhongMaterial({ color: 0x3fe0dc, transparent: true, opacity: 0.84, shininess: 90 }),
      );
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(pool.x, pool.y - 0.16, pool.z);
      this.scene.add(poolMesh);
      this.poolMeshes.push(poolMesh);
    }
  }

  buildIsland() {
    const atlas = buildAtlas();
    const texture = new THREE.CanvasTexture(atlas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    this.atlasTexture = texture;

    this.islandMaterial = new THREE.MeshLambertMaterial({ map: texture, vertexColors: true });
    this.island = new THREE.Mesh(buildWorldGeometry(this.world), this.islandMaterial);
    this.island.castShadow = true;
    this.island.receiveShadow = true;
    this.scene.add(this.island);
  }

  rebuildIsland() {
    const old = this.island.geometry;
    this.island.geometry = buildWorldGeometry(this.world);
    old.dispose();
  }

  buildScenery() {
    this.scenery = new THREE.Group();
    this.palms = [];
    for (const tree of this.world.trees) {
      const palm = createPalm(tree);
      this.palms.push(palm);
      this.scenery.add(palm);
    }
    for (const shell of this.world.shells) this.scenery.add(createShell(shell));
    for (const coral of this.world.corals) this.scenery.add(createCoral(coral));
    for (const crystal of this.world.crystals) this.scenery.add(createCrystalCluster(crystal));

    this.shrine = createShrine(this.world.shrine);
    this.shrineSlots = this.shrine.userData.slots;
    this.scenery.add(this.shrine);

    this.oysters = [];
    for (const spot of this.world.oysterSpots) {
      const oyster = createOyster(spot);
      this.oysters.push(oyster);
      this.scenery.add(oyster);
    }
    this.scene.add(this.scenery);
  }

  buildHand() {
    const hand = new THREE.Group();
    hand.scale.setScalar(0.66);
    hand.position.set(0.43, -0.38, -0.62);
    hand.rotation.set(0.16, -0.5, 0.34);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.033, 0.62, 7),
      new THREE.MeshLambertMaterial({ color: 0x9a6a37 }),
    );
    handle.rotation.x = -0.32;
    hand.add(handle);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.16, 7),
      new THREE.MeshLambertMaterial({ color: 0x2f4b63 }),
    );
    grip.position.set(0, -0.25, 0.09);
    grip.rotation.x = -0.32;
    hand.add(grip);

    const headMat = new THREE.MeshStandardMaterial({ color: 0xc3ccd6, roughness: 0.42, metalness: 0.3, flatShading: true });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.065, 0.075), headMat);
    head.position.set(0, 0.3, -0.09);
    head.rotation.z = 0.08;
    hand.add(head);
    const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.17, 4), headMat);
    tipA.position.set(0.2, 0.3, -0.09);
    tipA.rotation.z = -Math.PI / 2;
    hand.add(tipA);
    const tipB = tipA.clone();
    tipB.position.x = -0.2;
    tipB.rotation.z = Math.PI / 2;
    hand.add(tipB);

    // a small pearl charm tied to the handle
    const charm = createPearlMesh(0.32);
    charm.position.set(-0.04, -0.34, 0.04);
    hand.add(charm);

    this.hand = hand;
    this.hand.visible = false;
    this.camera.add(hand);
    this.scene.add(this.camera);
  }

  swing() {
    this.handSwing = 1;
  }

  setCinematic(on) {
    this.cinematic = on;
    this.hand.visible = !on;
  }

  setWaterLevel(level) {
    this.water.position.y = level;
  }

  setUnderwater(on) {
    this.scene.fog.color.set(on ? 0x2ab6c4 : this.golden ? 0xffc98a : 0xe3f9ff);
    this.scene.fog.near = on ? 2 : this.golden ? 120 : 130;
    this.scene.fog.far = on ? 26 : this.golden ? 380 : 340;
    this.scene.background.set(on ? 0x2ab6c4 : this.golden ? 0xffd8a0 : 0xe3f9ff);
  }

  // Golden dawn: the win state, and the light the win screenshot is lit by.
  setGolden(on) {
    this.golden = on;
    this.sun.color.set(on ? 0xffc470 : 0xfff6dc);
    this.sun.intensity = on ? 2.1 : 1.75;
    this.waterUniforms.uGolden.value = on ? 1 : 0;
    this.waterUniforms.uFogColor.value.set(on ? 0xffe0a4 : COLORS.fog);
    this.cloudMat.color.set(on ? 0xffefc8 : 0xf7fdff);
    this.sky.material.map = on ? this.goldenSkyTex : this.baseSkyTex;
    this.sky.material.color.set(0xffffff);
    this.sunSpriteMat?.color.set(on ? 0xffcf7a : 0xffffff);
    if (this.floorMaterial) this.floorMaterial.color.set(on ? 0xe8c58c : 0xcdb37c);
    if (on) {
      this.scene.fog.color.set(0xffd79a);
      this.scene.fog.near = 150;
      this.scene.fog.far = 420;
      this.scene.background.set(0xffd79a);
    } else {
      this.setUnderwater(false);
    }
  }

  setShrineFilled(count) {
    for (let i = 0; i < this.shrineSlots.length; i++) {
      const slot = this.shrineSlots[i];
      const on = i < count;
      slot.mat.color.set(on ? 0xfffbe8 : 0x22314a);
      slot.mat.emissive.set(on ? 0xffd98a : 0x0a1422);
      slot.mat.emissiveIntensity = on ? 1.5 : 0.7;
      slot.glow.material.opacity = on ? 0.95 : 0;
    }
  }

  setFocus(x, y, z) {
    this.focus.set(x, y, z);
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
  }

  update(dt, elapsed) {
    this.waterUniforms.uTime.value = elapsed;

    // shadows stay crisp by following the action
    this.sun.target.position.copy(this.focus);
    this.sun.position.set(this.focus.x + 36, this.focus.y + 58, this.focus.z + 64);
    this.sun.target.updateMatrixWorld();

    for (const slot of this.shrineSlots) {
      slot.pearl.position.y = slot.baseY + Math.sin(elapsed * 1.4 + slot.phase) * 0.06;
      slot.glow.position.y = slot.pearl.position.y;
      slot.pearl.rotation.y += dt * 0.6;
    }
    if (this.shrine) {
      const orb = this.shrine.userData.orb;
      if (orb) orb.rotation.y += dt * 1.2;
    }
    this.handSwing = Math.max(0, this.handSwing - dt * 3.6);
    const swing = Math.sin(this.handSwing * Math.PI) * this.handSwing;
    this.hand.position.set(0.43 - swing * 0.12, -0.38 - swing * 0.1, -0.62 - swing * 0.06);
    this.hand.rotation.set(0.16 + swing * 0.5, -0.5 + swing * 0.2, 0.34 - swing * 0.4);

    for (let i = 0; i < this.palms.length; i++) {
      const palm = this.palms[i];
      palm.children[0].rotation.z = Math.sin(elapsed * 0.8 + i * 1.7) * 0.035;
      palm.children[0].rotation.x = Math.cos(elapsed * 0.65 + i) * 0.02;
    }
    this.clouds.position.x = ((elapsed * 0.9) % 40) - 20;
    this.sky.position.copy(this.camera.position);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
