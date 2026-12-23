import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHorse } from './horse.js';
import './style.css';

const container = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfdcd8');
scene.fog = new THREE.Fog('#cfdcd8', 10, 26);
scene.environmentIntensity = 0.65;

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const environment = pmremGenerator.fromScene(room, 0.04);
scene.environment = environment.texture;
room.dispose();
pmremGenerator.dispose();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
const homePosition = new THREE.Vector3(4.2, 2.6, 5.2);
const homeTarget = new THREE.Vector3(0, 1.3, 0);
camera.position.copy(homePosition);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(homeTarget);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 3.2;
controls.maxDistance = 11;
controls.minPolarAngle = 0.2;
controls.maxPolarAngle = Math.PI / 2.05;
controls.zoomToCursor = true;
controls.update();

const hemisphere = new THREE.HemisphereLight('#f4f7ff', '#6f7460', 0.85);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight('#fff0d8', 2.4);
sun.position.set(4, 7, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -5;
sun.shadow.camera.right = 5;
sun.shadow.camera.top = 5;
sun.shadow.camera.bottom = -5;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 20;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.025;
sun.target.position.set(0, 1, 0);
scene.add(sun, sun.target);

const fill = new THREE.DirectionalLight('#cfe0ff', 0.45);
fill.position.set(-4, 3, -4);
scene.add(fill);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: '#87977a', roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const random = seededRandom(23);
const grass = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.008, 0.07, 3),
  new THREE.MeshStandardMaterial({ color: '#6b7d5c', roughness: 1 }),
  480,
);
const dummy = new THREE.Object3D();
for (let i = 0; i < 480; i += 1) {
  const angle = random() * Math.PI * 2;
  const radius = 2 + random() * 7;
  dummy.position.set(Math.cos(angle) * radius, 0.035, Math.sin(angle) * radius);
  dummy.rotation.set(0, random() * Math.PI, 0);
  dummy.scale.set(1, 0.5 + random() * 0.7, 1);
  dummy.updateMatrix();
  grass.setMatrixAt(i, dummy.matrix);
}
grass.instanceMatrix.needsUpdate = true;
grass.receiveShadow = true;
scene.add(grass);

const horse = createHorse();
horse.group.rotation.y = 0.2;
scene.add(horse.group);

const coatColors = {
  bay: '#4b2e23',
  chestnut: '#7d422c',
  grey: '#858783',
  black: '#202020',
};

let walking = false;

function setWalking(value) {
  walking = value;
  document.querySelectorAll('[data-mode]').forEach((button) => {
    const active = (button.dataset.mode === 'walk') === walking;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => setWalking(button.dataset.mode === 'walk'));
});

document.querySelectorAll('[data-coat]').forEach((button) => {
  button.addEventListener('click', () => {
    horse.setCoatColor(coatColors[button.dataset.coat]);
    document.querySelectorAll('[data-coat]').forEach((swatch) => {
      const active = swatch === button;
      swatch.classList.toggle('active', active);
      swatch.setAttribute('aria-pressed', String(active));
    });
  });
});

document.querySelector('#reset').addEventListener('click', () => {
  camera.position.copy(homePosition);
  controls.target.copy(homeTarget);
  controls.update();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let elapsed = 0;

renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.05);
  elapsed += delta;
  horse.update(elapsed, walking, delta);
  controls.update();
  renderer.render(scene, camera);
});
