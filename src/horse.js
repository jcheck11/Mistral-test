import * as THREE from 'three';

const unitSphere = new THREE.SphereGeometry(1, 32, 24);

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function ellipsoid(parent, material, position, scale, geometry = unitSphere) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, material, topRadius, bottomRadius, length) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 20),
    material,
  );
  mesh.position.y = -length / 2;
  mesh.scale.z = 0.9;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function tube(parent, material, points, radius, radialSegments = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 16, radius, radialSegments, false),
    material,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function createTorso(material) {
  const control = [
    { x: -1.22, y: 1.4, top: 0.04, bottom: 0.04, width: 0.03 },
    { x: -1.12, y: 1.4, top: 0.36, bottom: 0.34, width: 0.27 },
    { x: -0.88, y: 1.38, top: 0.48, bottom: 0.44, width: 0.4 },
    { x: -0.52, y: 1.36, top: 0.44, bottom: 0.48, width: 0.42 },
    { x: -0.08, y: 1.34, top: 0.42, bottom: 0.5, width: 0.4 },
    { x: 0.35, y: 1.36, top: 0.45, bottom: 0.48, width: 0.41 },
    { x: 0.7, y: 1.42, top: 0.52, bottom: 0.42, width: 0.43 },
    { x: 1.0, y: 1.48, top: 0.4, bottom: 0.34, width: 0.34 },
    { x: 1.2, y: 1.52, top: 0.04, bottom: 0.04, width: 0.03 },
  ];
  const shape = new THREE.CatmullRomCurve3(
    control.map((point) => new THREE.Vector3(point.x, point.top, point.bottom)),
  );
  const center = new THREE.CatmullRomCurve3(
    control.map((point) => new THREE.Vector3(point.y, point.width, 0)),
  );
  const lengthSegments = 72;
  const radialSegments = 32;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= lengthSegments; i += 1) {
    const t = i / lengthSegments;
    const s = shape.getPoint(t);
    const c = center.getPoint(t);
    const average = (s.y + s.z) / 2;
    const offset = (s.y - s.z) / 2;
    for (let j = 0; j < radialSegments; j += 1) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      positions.push(s.x, c.x + average * sin + offset * sin * sin, c.y * cos);
    }
  }

  for (let i = 0; i < lengthSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + next;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  const rearCenter = positions.length / 3;
  positions.push(control[0].x, control[0].y, 0);
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(rearCenter, j, (j + 1) % radialSegments);
  }

  const frontCenter = positions.length / 3;
  const last = control[control.length - 1];
  positions.push(last.x, last.y, 0);
  const frontRing = lengthSegments * radialSegments;
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(frontCenter, frontRing + ((j + 1) % radialSegments), frontRing + j);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

function createNeck(material) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.52, 1.46, 0),
    new THREE.Vector3(0.72, 1.66, 0),
    new THREE.Vector3(0.98, 1.94, 0),
    new THREE.Vector3(1.3, 2.2, 0),
  ]);
  const lengthSegments = 32;
  const radialSegments = 24;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= lengthSegments; i += 1) {
    const t = i / lengthSegments;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    const radius = 0.28 * (1 - t) + 0.2 * t + 0.04 * Math.sin(Math.PI * t);
    for (let j = 0; j < radialSegments; j += 1) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      positions.push(
        center.x + normal.x * sin * radius,
        center.y + normal.y * sin * radius,
        cos * radius * 0.74,
      );
    }
  }

  for (let i = 0; i < lengthSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + next;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

function createHead(material) {
  const control = [
    [0, -0.72],
    [0.1, -0.68],
    [0.14, -0.6],
    [0.13, -0.45],
    [0.16, -0.25],
    [0.2, -0.05],
    [0.21, 0.12],
    [0.14, 0.3],
    [0, 0.4],
  ].map(([radius, y]) => new THREE.Vector2(radius, y));
  const profile = new THREE.SplineCurve(control)
    .getPoints(64)
    .map((point) => new THREE.Vector2(Math.max(0, point.x), point.y));
  const geometry = new THREE.LatheGeometry(profile, 48);
  geometry.rotateY(Math.PI);
  geometry.scale(1.1, 1, 0.78);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

function createLeg(parent, materials, { x, z, front, phase }) {
  const root = new THREE.Group();
  root.position.set(x, front ? 1.25 : 1.29, z);
  parent.add(root);

  const upperLength = front ? 0.58 : 0.62;
  const lowerLength = 0.55;
  cylinder(root, materials.coat, front ? 0.1 : 0.14, front ? 0.065 : 0.085, upperLength);

  const knee = new THREE.Group();
  knee.position.y = -upperLength;
  root.add(knee);
  ellipsoid(knee, materials.coat, [0, 0, 0], front ? [0.065, 0.08, 0.055] : [0.08, 0.09, 0.065]);
  cylinder(knee, materials.coat, 0.06, 0.045, lowerLength);

  const fetlock = new THREE.Group();
  fetlock.position.y = -lowerLength;
  knee.add(fetlock);
  ellipsoid(fetlock, materials.coat, [0, 0, 0], [0.05, 0.06, 0.045]);

  const hoof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.085, 0.12, 20),
    materials.hoof,
  );
  hoof.position.set(0.02, -0.06, 0);
  hoof.scale.z = 0.78;
  hoof.castShadow = true;
  hoof.receiveShadow = false;
  fetlock.add(hoof);

  const baseRoot = front ? 0 : -0.2;
  const baseKnee = front ? 0 : 0.38;
  const baseFetlock = front ? 0 : -0.18;
  root.rotation.z = baseRoot;
  knee.rotation.z = baseKnee;
  fetlock.rotation.z = baseFetlock;

  return { root, knee, fetlock, phase, baseRoot, baseKnee, baseFetlock };
}

export function createHorse() {
  const group = new THREE.Group();
  group.name = 'Horse';

  const coat = new THREE.MeshPhysicalMaterial({
    color: '#4b2e23',
    roughness: 0.72,
    metalness: 0,
    clearcoat: 0.05,
    clearcoatRoughness: 0.85,
    envMapIntensity: 0.35,
  });
  const muzzle = coat.clone();
  const mane = new THREE.MeshStandardMaterial({
    color: '#1c1512',
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const hoof = new THREE.MeshStandardMaterial({ color: '#211d1a', roughness: 0.55, metalness: 0.03 });
  const eye = new THREE.MeshPhysicalMaterial({
    color: '#050505',
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
  });
  const highlight = new THREE.MeshBasicMaterial({ color: '#d9d9d9' });
  const innerEar = new THREE.MeshStandardMaterial({ color: '#6b4438', roughness: 0.9 });
  const materials = { coat, muzzle, mane, hoof, eye, highlight, innerEar };

  const torso = createTorso(coat);
  group.add(torso);
  group.add(createNeck(coat));

  const head = new THREE.Group();
  head.position.set(1.34, 2.28, 0);
  head.rotation.z = 0.42;
  group.add(head);
  const baseHeadY = head.position.y;
  const baseHeadRotation = head.rotation.z;

  head.add(createHead(coat));
  ellipsoid(head, muzzle, [0, -0.6, 0], [0.14, 0.11, 0.12]);

  for (const side of [-1, 1]) {
    ellipsoid(head, eye, [0.09, -0.04, side * 0.158], [0.032, 0.038, 0.018]);
    ellipsoid(head, highlight, [0.1, -0.025, side * 0.174], [0.005, 0.006, 0.003]);
    ellipsoid(head, eye, [0.06, -0.6, side * 0.105], [0.025, 0.032, 0.012]);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 16), coat);
    ear.position.set(0, 0.32, side * 0.09);
    ear.rotation.z = -0.18;
    ear.rotation.x = side * 0.1;
    ear.castShadow = true;
    head.add(ear);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.17, 12), innerEar);
    inner.position.set(0.028, 0.32, side * 0.09);
    inner.rotation.z = -0.18;
    inner.rotation.x = side * 0.1;
    head.add(inner);
  }

  for (let i = 0; i < 10; i += 1) {
    const z = (i - 4.5) * 0.018;
    tube(
      head,
      mane,
      [
        new THREE.Vector3(0, 0.32, z),
        new THREE.Vector3(0.06, 0.17, z + 0.015),
        new THREE.Vector3(0.11, 0, z + 0.03),
      ],
      0.014,
    );
  }

  const maneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.43, 1.85, 0.03),
    new THREE.Vector3(0.7, 2.09, 0.03),
    new THREE.Vector3(0.96, 2.31, 0.03),
    new THREE.Vector3(1.14, 2.45, 0.03),
  ]);
  tube(group, mane, maneCurve.points, 0.045, 8);
  const maneRandom = seededRandom(11);
  for (let i = 0; i < 54; i += 1) {
    const t = i / 53;
    const start = maneCurve.getPoint(t);
    start.y += 0.08;
    start.z += 0.04 + (maneRandom() - 0.5) * 0.04;
    const end = start.clone().add(new THREE.Vector3(-0.06, -0.22 - maneRandom() * 0.18, 0.14 + maneRandom() * 0.14));
    tube(
      group,
      mane,
      [
        start,
        start.clone().add(new THREE.Vector3(-0.03, -0.12, 0.1)),
        end,
      ],
      0.012 + maneRandom() * 0.012,
    );
  }

  const tail = new THREE.Group();
  tail.position.set(-1.17, 1.55, 0);
  group.add(tail);
  ellipsoid(tail, mane, [0, 0, 0], [0.14, 0.2, 0.13]);
  tube(
    tail,
    mane,
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.22, -0.35, 0),
      new THREE.Vector3(-0.32, -0.75, 0),
      new THREE.Vector3(-0.28, -1.18, 0),
    ],
    0.09,
    12,
  );
  const tailRandom = seededRandom(7);
  for (let i = 0; i < 48; i += 1) {
    const z = (tailRandom() - 0.5) * 0.18;
    const length = 1 + tailRandom() * 0.35;
    const spread = (tailRandom() - 0.5) * 0.22;
    tube(
      tail,
      mane,
      [
        new THREE.Vector3(0, 0, z * 0.3),
        new THREE.Vector3(-0.2 - tailRandom() * 0.12, -0.35, z + spread * 0.2),
        new THREE.Vector3(-0.3 - tailRandom() * 0.18, -0.75, z + spread * 0.6),
        new THREE.Vector3(-0.25 - tailRandom() * 0.25, -length, z + spread),
      ],
      0.018 + tailRandom() * 0.018,
    );
  }

  const legs = [
    createLeg(group, materials, { x: 0.72, z: 0.18, front: true, phase: 0 }),
    createLeg(group, materials, { x: 0.72, z: -0.18, front: true, phase: Math.PI }),
    createLeg(group, materials, { x: -0.78, z: 0.2, front: false, phase: Math.PI }),
    createLeg(group, materials, { x: -0.78, z: -0.2, front: false, phase: 0 }),
  ];

  function setCoatColor(value) {
    const color = new THREE.Color(value);
    coat.color.copy(color);
    muzzle.color.copy(color).multiplyScalar(0.85);
    mane.color.copy(color).multiplyScalar(0.18);
    innerEar.color.copy(color).multiplyScalar(0.55);
  }

  let walkBlend = 0;

  function update(time, walking, delta) {
    walkBlend = THREE.MathUtils.damp(walkBlend, walking ? 1 : 0, 5, delta);
    const phase = time * 4.4;

    for (const leg of legs) {
      const swing = Math.sin(phase + leg.phase);
      const flex = Math.max(0, Math.cos(phase + leg.phase));
      leg.root.rotation.z = leg.baseRoot + swing * 0.26 * walkBlend;
      leg.knee.rotation.z = leg.baseKnee - flex * 0.38 * walkBlend;
      leg.fetlock.rotation.z = leg.baseFetlock + Math.max(0, -swing) * 0.14 * walkBlend;
    }

    head.rotation.z = baseHeadRotation + Math.sin(time * 1.3) * 0.025 + Math.sin(phase) * 0.018 * walkBlend;
    head.position.y = baseHeadY + Math.sin(time * 1.3) * 0.008;
    tail.rotation.y = Math.sin(time * 0.85) * 0.07 + Math.sin(phase * 0.5) * 0.025 * walkBlend;
    tail.rotation.z = Math.sin(time * 0.65) * 0.025;
    torso.scale.y = 1 + Math.sin(time * 1.8) * 0.006;
  }

  setCoatColor('#4b2e23');

  return { group, setCoatColor, update };
}
