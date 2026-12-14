import * as THREE from 'three';
import type { AutarchMaterialSet } from './materials';

export interface ExplodableArmorPart {
  object: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeDelta: THREE.Vector3;
}

export interface Autarch3DRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  sternumLightAnchor: THREE.Object3D;
  tier2Parts: THREE.Object3D[];
  tier3Parts: THREE.Object3D[];
  tier4Parts: THREE.Object3D[];
  explodables: ExplodableArmorPart[];
  geometries: THREE.BufferGeometry[];
  setTierVisibility: (tier: 1 | 2 | 3 | 4) => void;
  setExplodeAmount: (amount: number) => void;
  dispose: () => void;
}

function makeAnatomicalLathe(
  controlPoints: Array<[number, number]>,
  scaleX: number,
  scaleZ: number,
  radialSegments = 22,
  sampleSteps = 20,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.LatheGeometry {
  const curve = new THREE.SplineCurve(
    controlPoints.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)),
  );
  const sampled = curve.getPoints(sampleSteps);
  const geo = new THREE.LatheGeometry(sampled, radialSegments, phiStart, phiLength);
  geo.scale(scaleX, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

function makeBeveledCurve(
  points: Array<[number, number]>,
  depth: number,
  bevel = 0.01,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    steps: 1,
  });
  geo.center();
  return geo;
}

export function createAutarchModel(
  mats: AutarchMaterialSet,
  castShadows: boolean,
): Autarch3DRig {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const explodables: ExplodableArmorPart[] = [];
  const registerExplodable = (obj: THREE.Object3D, dx: number, dy: number, dz: number) => {
    explodables.push({
      object: obj,
      restPos: obj.position.clone(),
      explodeDelta: new THREE.Vector3(dx, dy, dz),
    });
  };

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    receiveShadow = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadows;
    m.receiveShadow = receiveShadow;
    return m;
  };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const tier2Parts: THREE.Object3D[] = [];
  const tier3Parts: THREE.Object3D[] = [];
  const tier4Parts: THREE.Object3D[] = [];

  // =========================================================
  // 1. LOWER BODY: ANATOMICAL HUMAN LEGS, CALVES, THIGHS, FEET
  // =========================================================
  const buildLeg = (side: -1 | 1) => {
    const legRoot = new THREE.Group();
    legRoot.position.set(side * 0.105, 0, 0);

    // Sculpted Human Boot / Foot (bottom flush at y = 0)
    const soleGeo = track(
      makeBeveledCurve(
        [
          [-0.042, -0.095],
          [0.042, -0.095],
          [0.048, 0.03],
          [0.036, 0.115],
          [0, 0.132],
          [-0.036, 0.115],
          [-0.048, 0.03],
        ],
        0.024,
        0.008,
      ),
    );
    soleGeo.rotateX(Math.PI / 2);
    const sole = makeMesh(soleGeo, mats.obsidianFrame);
    sole.position.set(0, 0.02, 0.035);
    legRoot.add(sole);

    // Curved Anatomical Foot Arch Shell
    const footDomeGeo = track(new THREE.SphereGeometry(0.05, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
    footDomeGeo.scale(0.95, 0.72, 2.05);
    const footDome = makeMesh(footDomeGeo, mats.adamantiumArmor);
    footDome.position.set(0, 0.036, 0.042);
    footDome.rotation.x = 0.08;
    legRoot.add(footDome);
    registerExplodable(footDome, side * 0.04, 0.02, 0.08);

    // Heel Counter
    const heelGeo = track(new THREE.SphereGeometry(0.042, 16, 12));
    heelGeo.scale(0.92, 1.15, 1.08);
    const heel = makeMesh(heelGeo, mats.adamantiumPlates);
    heel.position.set(0, 0.056, -0.038);
    legRoot.add(heel);

    // Ankle & Lower Leg Muscle Core (Achilles -> Gastrocnemius Calf -> Knee)
    const lowerLegGeo = track(
      makeAnatomicalLathe(
        [
          [0.034, 0.06],
          [0.036, 0.14],
          [0.052, 0.25],
          [0.060, 0.34],
          [0.052, 0.43],
          [0.046, 0.49],
        ],
        0.92,
        1.05,
        22,
        18,
      ),
    );
    const lowerLegCore = makeMesh(lowerLegGeo, mats.obsidianFrame);
    lowerLegCore.position.set(0, 0, -0.006);
    legRoot.add(lowerLegCore);

    // Anterior Sculpted Shin Greave (wraps smoothly over tibia)
    const shinArmorGeo = track(
      makeAnatomicalLathe(
        [
          [0.040, 0.10],
          [0.046, 0.18],
          [0.057, 0.30],
          [0.062, 0.40],
          [0.053, 0.47],
        ],
        0.96,
        1.14,
        18,
        14,
        -Math.PI * 0.38,
        Math.PI * 0.76,
      ),
    );
    const shinArmor = makeMesh(shinArmorGeo, mats.adamantiumArmor);
    shinArmor.position.set(0, 0, 0.002);
    legRoot.add(shinArmor);
    registerExplodable(shinArmor, side * 0.05, 0, 0.11);

    // Rear Calf Sculpted Muscle Armor Plate
    const calfArmorGeo = track(
      makeAnatomicalLathe(
        [
          [0.041, 0.16],
          [0.059, 0.27],
          [0.065, 0.35],
          [0.055, 0.43],
        ],
        0.95,
        1.15,
        18,
        12,
        Math.PI * 0.62,
        Math.PI * 0.76,
      ),
    );
    const calfArmor = makeMesh(calfArmorGeo, mats.adamantiumPlates);
    calfArmor.position.set(0, 0, -0.012);
    legRoot.add(calfArmor);
    registerExplodable(calfArmor, side * 0.04, 0, -0.10);

    // Knee Capsule & Rounded Patella Armor
    const kneeGeo = track(new THREE.SphereGeometry(0.051, 20, 16));
    kneeGeo.scale(0.95, 1.08, 1.02);
    const knee = makeMesh(kneeGeo, mats.obsidianFrame);
    knee.position.set(0, 0.50, 0.002);
    legRoot.add(knee);

    const patellaGeo = track(new THREE.SphereGeometry(0.044, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
    patellaGeo.rotateX(Math.PI / 2);
    patellaGeo.scale(0.92, 1.18, 0.65);
    const patella = makeMesh(patellaGeo, mats.adamantiumArmor);
    patella.position.set(0, 0.505, 0.036);
    legRoot.add(patella);
    registerExplodable(patella, side * 0.03, 0, 0.13);

    // Tier 4 Sleek Knee Ridge Crest
    const kneeCrestGeo = track(new THREE.SphereGeometry(0.025, 14, 10));
    kneeCrestGeo.scale(0.45, 2.2, 0.8);
    const kneeCrest = makeMesh(kneeCrestGeo, mats.titaniumTrim);
    kneeCrest.position.set(side * 0.048, 0.52, 0.02);
    kneeCrest.rotation.z = side * -0.14;
    legRoot.add(kneeCrest);
    tier4Parts.push(kneeCrest);

    // Anatomical Thigh Core & Quadricep Armor (angled slightly inward from hip to knee)
    const thighPivot = new THREE.Group();
    thighPivot.position.set(0, 0.505, 0);
    thighPivot.rotation.z = side * -0.035;
    legRoot.add(thighPivot);

    const thighGeo = track(
      makeAnatomicalLathe(
        [
          [0.050, 0.0],
          [0.062, 0.10],
          [0.076, 0.22],
          [0.083, 0.34],
          [0.076, 0.43],
        ],
        0.96,
        1.08,
        24,
        18,
      ),
    );
    const thighCore = makeMesh(thighGeo, mats.obsidianFrame);
    thighPivot.add(thighCore);

    // Outer & Anterior Quadricep Adamantium Wrap
    const quadArmorGeo = track(
      makeAnatomicalLathe(
        [
          [0.056, 0.05],
          [0.070, 0.14],
          [0.083, 0.26],
          [0.086, 0.37],
          [0.076, 0.43],
        ],
        1.02,
        1.14,
        20,
        14,
        side > 0 ? -Math.PI * 0.35 : -Math.PI * 0.65,
        Math.PI * 1.0,
      ),
    );
    const quadArmor = makeMesh(quadArmorGeo, mats.adamantiumArmor);
    quadArmor.position.set(side * 0.005, 0, 0.005);
    thighPivot.add(quadArmor);
    registerExplodable(quadArmor, side * 0.11, 0.01, 0.09);

    // Hip Joint Sphere
    const hipBallGeo = track(new THREE.SphereGeometry(0.068, 20, 16));
    const hipBall = makeMesh(hipBallGeo, mats.obsidianFrame);
    hipBall.position.set(0, 0.44, 0);
    thighPivot.add(hipBall);

    // Natural standing outward toe angle
    legRoot.rotation.y = side * -0.08;
    return legRoot;
  };

  bodyPivot.add(buildLeg(-1));
  bodyPivot.add(buildLeg(1));

  // =========================================================
  // 2. PELVIS, HIPS, HUMAN V-TAPER TORSO & CHEST MUSCULATURE
  // =========================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.94, 0);
  bodyPivot.add(pelvisGroup);

  const pelvisLatheGeo = track(
    makeAnatomicalLathe(
      [
        [0.06, -0.06],
        [0.125, -0.02],
        [0.146, 0.05],
        [0.134, 0.11],
      ],
      1.18,
      0.76,
      24,
      12,
    ),
  );
  const pelvisCore = makeMesh(pelvisLatheGeo, mats.obsidianFrame);
  pelvisGroup.add(pelvisCore);

  // Sleek Tailored Pelvic V-Plate & Iliac Hip Armor (flush athletic wrap)
  const pelvicPlateGeo = track(
    makeBeveledCurve(
      [
        [-0.068, 0.048],
        [0.068, 0.048],
        [0.056, -0.012],
        [0.022, -0.055],
        [-0.022, -0.055],
        [-0.056, -0.012],
      ],
      0.014,
      0.005,
    ),
  );
  const pelvicShield = makeMesh(pelvicPlateGeo, mats.adamantiumArmor);
  pelvicShield.position.set(0, 0.012, 0.112);
  pelvicShield.rotation.x = 0.09;
  pelvisGroup.add(pelvicShield);
  registerExplodable(pelvicShield, 0, -0.03, 0.12);

  for (const side of [-1, 1] as const) {
    const iliacGeo = track(
      makeBeveledCurve(
        [
          [-0.052, 0.042],
          [0.052, 0.042],
          [0.042, -0.038],
          [-0.042, -0.038],
        ],
        0.012,
        0.005,
      ),
    );
    iliacGeo.rotateY(Math.PI / 2);
    const iliac = makeMesh(iliacGeo, mats.adamantiumPlates);
    iliac.position.set(side * 0.148, 0.032, 0.0);
    iliac.rotation.z = side * -0.14;
    pelvisGroup.add(iliac);
    registerExplodable(iliac, side * 0.12, 0, 0);
  }

  // Torso Group (Waist -> Ribcage -> Chest -> Trapezius)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.03, 0);
  bodyPivot.add(torsoGroup);

  // Continuous Organic Human Torso Muscle Core
  const torsoLatheGeo = track(
    makeAnatomicalLathe(
      [
        [0.124, -0.01], // Lower waist
        [0.120, 0.08], // Tapered athletic waist
        [0.145, 0.19], // Lower ribcage
        [0.186, 0.31], // Mid chest / lats
        [0.198, 0.40], // Broad upper chest / shoulders
        [0.132, 0.465], // Smooth human trapezius slope
        [0.066, 0.495], // Lowered neck base collar
      ],
      1.16,
      0.72,
      28,
      24,
    ),
  );
  const torsoCore = makeMesh(torsoLatheGeo, mats.obsidianFrame);
  torsoGroup.add(torsoCore);

  // Tailored Sculpted 6-Pack Abdominal Armor Segments (sleek beveled plates, flush contour)
  for (let row = 0; row < 3; row++) {
    const halfW = 0.034 + row * 0.005;
    const halfH = 0.021;
    for (const side of [-1, 1] as const) {
      const abGeo = track(
        makeBeveledCurve(
          [
            [-halfW, -halfH],
            [halfW, -halfH],
            [halfW * 1.06, halfH],
            [-halfW * 0.94, halfH],
          ],
          0.010,
          0.004,
        ),
      );
      const ab = makeMesh(abGeo, row === 1 ? mats.adamantiumArmor : mats.adamantiumPlates);
      ab.position.set(side * (0.044 + row * 0.004), 0.050 + row * 0.058, 0.089 + row * 0.007);
      ab.rotation.y = side * 0.16;
      ab.rotation.x = -0.07;
      torsoGroup.add(ab);
      registerExplodable(ab, side * 0.03, 0, 0.12);
    }
  }

  // Lateral Oblique & Serratus Muscle Ribs
  for (const side of [-1, 1] as const) {
    for (let r = 0; r < 3; r++) {
      const serrGeo = track(new THREE.CapsuleGeometry(0.009, 0.068, 6, 10));
      serrGeo.rotateX(Math.PI / 2);
      const serr = makeMesh(serrGeo, r === 1 ? mats.titaniumTrim : mats.adamantiumPlates);
      serr.position.set(side * (0.146 + r * 0.011), 0.11 + r * 0.055, 0.025);
      serr.rotation.y = side * 0.42;
      serr.rotation.z = side * 0.28;
      torsoGroup.add(serr);
      if (r === 2) tier2Parts.push(serr);
    }
  }

  // Sculpted Angular-Curved Pectoral Armor Plates (sleek athletic chest, not spheres)
  for (const side of [-1, 1] as const) {
    const pecGeo = track(
      makeBeveledCurve(
        [
          [side * -0.072, -0.062],
          [side * 0.062, -0.054],
          [side * 0.092, 0.032],
          [side * 0.055, 0.072],
          [side * -0.064, 0.058],
        ],
        0.016,
        0.007,
      ),
    );
    const pec = makeMesh(pecGeo, mats.adamantiumArmor);
    pec.position.set(side * 0.108, 0.345, 0.112);
    pec.rotation.y = side * 0.28;
    pec.rotation.x = -0.14;
    pec.rotation.z = side * 0.05;
    torsoGroup.add(pec);
    registerExplodable(pec, side * 0.1, 0.03, 0.15);

    // Flush Sculpted Clavicle / Trapezius Collar Armor
    const clavGeo = track(
      makeBeveledCurve(
        [
          [side * -0.072, -0.016],
          [side * 0.078, -0.008],
          [side * 0.068, 0.018],
          [side * -0.066, 0.014],
        ],
        0.012,
        0.005,
      ),
    );
    const clav = makeMesh(clavGeo, mats.titaniumTrim);
    clav.position.set(side * 0.122, 0.432, 0.064);
    clav.rotation.x = -0.58;
    clav.rotation.y = side * 0.32;
    clav.rotation.z = side * -0.18;
    torsoGroup.add(clav);
    registerExplodable(clav, side * 0.07, 0.07, 0.07);
  }

  // Recessed Sternum Arc Reactor Core & Intercostal Energy Veins
  const reactorGroup = new THREE.Group();
  reactorGroup.position.set(0, 0.348, 0.142);
  torsoGroup.add(reactorGroup);
  registerExplodable(reactorGroup, 0, 0, 0.2);

  const bezelGeo = track(new THREE.TorusGeometry(0.050, 0.012, 12, 24));
  const reactorBezel = makeMesh(bezelGeo, mats.adamantiumPlates);
  reactorGroup.add(reactorBezel);

  const coreGeo = track(new THREE.CylinderGeometry(0.040, 0.040, 0.022, 24));
  coreGeo.rotateX(Math.PI / 2);
  const reactorCoreMesh = makeMesh(coreGeo, mats.reactorCore, false);
  reactorCoreMesh.castShadow = false;
  reactorGroup.add(reactorCoreMesh);

  for (const side of [-1, 1] as const) {
    for (const dy of [-0.018, 0.016]) {
      const veinGeo = track(new THREE.CapsuleGeometry(0.0045, 0.068, 4, 8));
      veinGeo.rotateZ(Math.PI / 2);
      const vein = makeMesh(veinGeo, mats.conduitEmitter, false);
      vein.castShadow = false;
      vein.position.set(side * 0.078, dy, -0.005);
      vein.rotation.z = side * (dy > 0 ? 0.26 : -0.2);
      vein.rotation.y = side * -0.28;
      reactorGroup.add(vein);
    }
  }

  // Tier 3 Outer Hexagonal Reactor Shroud
  const shroudGeo = track(new THREE.TorusGeometry(0.066, 0.008, 8, 6));
  const shroud = makeMesh(shroudGeo, mats.titaniumTrim);
  shroud.position.z = 0.008;
  reactorGroup.add(shroud);
  tier3Parts.push(shroud);

  const sternumLightAnchor = new THREE.Object3D();
  sternumLightAnchor.position.set(0, 0.348, 0.22);
  torsoGroup.add(sternumLightAnchor);

  // Back Scapula Muscles & Curved Human Spine Segments
  for (let v = 0; v < 6; v++) {
    const vertGeo = track(new THREE.SphereGeometry(0.026, 12, 10));
    vertGeo.scale(1.1, 0.9, 0.8);
    const vert = makeMesh(vertGeo, mats.adamantiumPlates);
    const sCurve = Math.sin((v / 5) * Math.PI) * 0.018;
    vert.position.set(0, 0.07 + v * 0.068, -0.102 - sCurve);
    torsoGroup.add(vert);
    registerExplodable(vert, 0, 0, -0.12);
  }

  for (const side of [-1, 1] as const) {
    const scapGeo = track(new THREE.SphereGeometry(0.105, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
    scapGeo.rotateX(-Math.PI / 2);
    scapGeo.scale(0.95, 1.05, 0.45);
    const scap = makeMesh(scapGeo, mats.adamantiumArmor);
    scap.position.set(side * 0.095, 0.35, -0.088);
    scap.rotation.y = side * 0.28;
    torsoGroup.add(scap);
    registerExplodable(scap, side * 0.09, 0.03, -0.15);

    // Tier 3 Sleek Dorsal Aero Stabilizer Fins
    const finGeo = track(
      makeBeveledCurve(
        [
          [0, -0.05],
          [side * 0.065, 0.03],
          [side * 0.095, 0.21],
          [side * 0.015, 0.13],
        ],
        0.018,
        0.006,
      ),
    );
    const fin = makeMesh(finGeo, mats.adamantiumArmor);
    fin.position.set(side * 0.135, 0.47, -0.115);
    fin.rotation.y = side * 0.35;
    fin.rotation.x = -0.18;
    torsoGroup.add(fin);
    tier3Parts.push(fin);
    registerExplodable(fin, side * 0.13, 0.09, -0.16);
  }

  // Tier 3 Armored Neck Collar Gorget (lowered for compact neck)
  const gorgetGeo = track(
    new THREE.CylinderGeometry(0.092, 0.114, 0.044, 20, 1, true, Math.PI * 0.65, Math.PI * 1.7),
  );
  const gorget = makeMesh(gorgetGeo, mats.adamantiumPlates);
  gorget.position.set(0, 0.468, -0.012);
  gorget.rotation.y = Math.PI;
  torsoGroup.add(gorget);
  tier3Parts.push(gorget);

  // =========================================================
  // 3. HUMAN NECK (SHORTENED BY ~2 INCHES) & SCULPTED HEAD/FACE
  // =========================================================
  const neckGeo = track(
    makeAnatomicalLathe(
      [
        [0.064, 0.462],
        [0.056, 0.495],
        [0.052, 0.525],
        [0.054, 0.550],
      ],
      0.96,
      1.02,
      20,
      10,
    ),
  );
  const neckCore = makeMesh(neckGeo, mats.obsidianFrame);
  torsoGroup.add(neckCore);

  // Subtle Integrated Sternocleidomastoid Muscle Tendons
  for (const side of [-1, 1] as const) {
    const scmGeo = track(new THREE.CapsuleGeometry(0.011, 0.046, 6, 10));
    const scm = makeMesh(scmGeo, mats.adamantiumPlates);
    scm.position.set(side * 0.030, 0.500, 0.014);
    scm.rotation.z = side * -0.24;
    scm.rotation.x = 0.18;
    torsoGroup.add(scm);
  }

  // Head lowered 0.053 units (~2.1 inches shorter neck)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.532, 0.010);
  torsoGroup.add(headPivot);

  // Sculpted Human Cranium & Jaw Core (sleek anatomical taper, no puffy spheres)
  const skullGeo = track(
    makeAnatomicalLathe(
      [
        [0.018, 0.012], // Chin underside
        [0.048, 0.042], // Clean human jawline
        [0.072, 0.092], // Cheekbone curve
        [0.084, 0.142], // Temples / Orbital brow
        [0.088, 0.192], // Parietal dome
        [0.068, 0.240], // Upper crown
        [0.018, 0.262], // Vertex
      ],
      0.85,
      1.03,
      28,
      20,
    ),
  );
  const skullCore = makeMesh(skullGeo, mats.obsidianFrame);
  skullCore.position.set(0, 0, -0.006);
  headPivot.add(skullCore);

  // Smooth Brushed Adamantium Cranial Dome / Helmet Cap
  const helmetGeo = track(new THREE.SphereGeometry(0.091, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.54));
  helmetGeo.scale(0.86, 1.10, 1.05);
  const helmet = makeMesh(helmetGeo, mats.adamantiumArmor);
  helmet.position.set(0, 0.152, -0.008);
  helmet.rotation.x = -0.16;
  headPivot.add(helmet);
  registerExplodable(helmet, 0, 0.14, -0.04);

  // Subtle Sagittal Cranial Seam Ridge
  const crestGeo = track(new THREE.CapsuleGeometry(0.007, 0.125, 6, 10));
  crestGeo.rotateX(Math.PI / 2 - 0.16);
  const crest = makeMesh(crestGeo, mats.adamantiumPlates);
  crest.position.set(0, 0.242, -0.014);
  headPivot.add(crest);
  registerExplodable(crest, 0, 0.18, 0);

  // Tier 4 Sovereign Cranial Crown Fin
  const crownGeo = track(
    makeBeveledCurve(
      [
        [0, -0.02],
        [0.012, 0.045],
        [0, 0.075],
        [-0.012, 0.045],
      ],
      0.11,
      0.004,
    ),
  );
  crownGeo.rotateY(Math.PI / 2);
  const crown = makeMesh(crownGeo, mats.titaniumTrim);
  crown.position.set(0, 0.264, 0.002);
  headPivot.add(crown);
  tier4Parts.push(crown);

  // Sleek Sculpted Forehead Visor & Brow Arch (leaves eyes unobstructed)
  const browGeo = track(
    makeBeveledCurve(
      [
        [-0.062, -0.006],
        [-0.018, -0.012],
        [0, -0.018],
        [0.018, -0.012],
        [0.062, -0.006],
        [0.056, 0.026],
        [0, 0.034],
        [-0.056, 0.026],
      ],
      0.012,
      0.004,
    ),
  );
  const brow = makeMesh(browGeo, mats.adamantiumArmor);
  brow.position.set(0, 0.174, 0.076);
  brow.rotation.x = -0.22;
  headPivot.add(brow);
  registerExplodable(brow, 0, 0.05, 0.14);

  // Sleek Sculpted Nasal Bridge
  const noseGeo = track(
    makeBeveledCurve(
      [
        [-0.007, 0.026],
        [0.007, 0.026],
        [0.010, -0.022],
        [0, -0.028],
        [-0.010, -0.022],
      ],
      0.014,
      0.003,
    ),
  );
  const nose = makeMesh(noseGeo, mats.adamantiumArmor);
  nose.position.set(0, 0.128, 0.088);
  nose.rotation.x = -0.18;
  headPivot.add(nose);

  // Recessed Orbital Sockets, Glowing Almond Eyes, Swept Cheekbones & Temporal Uplinks
  for (const side of [-1, 1] as const) {
    // Sleek Swept Cheekbone Plate (angled flush below eye socket, never covering eye)
    const cheekGeo = track(
      makeBeveledCurve(
        [
          [side * -0.028, 0.018],
          [side * 0.026, 0.024],
          [side * 0.032, -0.022],
          [side * -0.016, -0.036],
        ],
        0.008,
        0.003,
      ),
    );
    const cheek = makeMesh(cheekGeo, mats.adamantiumArmor);
    cheek.position.set(side * 0.044, 0.104, 0.066);
    cheek.rotation.y = side * 0.52;
    cheek.rotation.x = 0.08;
    headPivot.add(cheek);
    registerExplodable(cheek, side * 0.08, 0, 0.11);

    // Crisp Unobstructed Almond Optical Eye Emitter
    const eyeGeo = track(new THREE.CapsuleGeometry(0.0055, 0.022, 4, 8));
    eyeGeo.rotateZ(Math.PI / 2);
    const eye = makeMesh(eyeGeo, mats.eyeEmitter, false);
    eye.castShadow = false;
    eye.position.set(side * 0.031, 0.144, 0.087);
    eye.rotation.z = side * 0.13;
    eye.rotation.y = side * 0.24;
    headPivot.add(eye);

    // Temporal Ear Sensor + Internet Uplink Status
    const earGeo = track(new THREE.CylinderGeometry(0.023, 0.023, 0.014, 16));
    earGeo.rotateZ(Math.PI / 2);
    const ear = makeMesh(earGeo, mats.adamantiumPlates);
    ear.position.set(side * 0.079, 0.125, -0.004);
    headPivot.add(ear);

    const uplinkGeo = track(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 12));
    uplinkGeo.rotateZ(Math.PI / 2);
    const uplink = makeMesh(uplinkGeo, mats.internetUplink, false);
    uplink.castShadow = false;
    uplink.position.set(side * 0.082, 0.125, -0.004);
    headPivot.add(uplink);
  }

  // Crisp Recessed Mouth Vocalizer Aperture (unobstructed)
  const mouthCoreGeo = track(new THREE.CapsuleGeometry(0.005, 0.032, 4, 8));
  mouthCoreGeo.rotateZ(Math.PI / 2);
  const mouthCore = makeMesh(mouthCoreGeo, mats.mouthEmitter, false);
  mouthCore.castShadow = false;
  mouthCore.position.set(0, 0.072, 0.083);
  headPivot.add(mouthCore);

  // Articulated Sculpted Human Chin & Mandible Plate (chiseled, never covers mouth)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.072, 0.012);
  headPivot.add(jawPivot);

  const chinGeo = track(
    makeBeveledCurve(
      [
        [-0.036, 0.010],
        [0.036, 0.010],
        [0.026, -0.028],
        [0.012, -0.038],
        [-0.012, -0.038],
        [-0.026, -0.028],
      ],
      0.012,
      0.004,
    ),
  );
  const chin = makeMesh(chinGeo, mats.adamantiumArmor);
  chin.position.set(0, -0.028, 0.068);
  chin.rotation.x = 0.22;
  jawPivot.add(chin);
  registerExplodable(chin, 0, -0.07, 0.13);

  // =========================================================
  // 4. HUMAN SHOULDERS, ARMS, FOREARMS & ARTICULATED HANDS
  // =========================================================
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.218, 0.402, 0);

    // Integrated Shoulder Ball Socket tucked flush into upper chest
    const shoulderJointGeo = track(new THREE.SphereGeometry(0.052, 18, 14));
    const shoulderJoint = makeMesh(shoulderJointGeo, mats.obsidianFrame);
    armPivot.add(shoulderJoint);

    // Sculpted Teardrop Human Deltoid Muscle Cap
    const deltoidGeo = track(new THREE.SphereGeometry(0.068, 22, 18));
    deltoidGeo.scale(0.76, 1.28, 0.90);
    const deltoid = makeMesh(deltoidGeo, mats.adamantiumArmor);
    deltoid.position.set(side * 0.018, -0.028, 0.0);
    deltoid.rotation.z = side * 0.20;
    armPivot.add(deltoid);
    registerExplodable(deltoid, side * 0.14, 0.05, 0);

    // Tier 2 Secondary Layered Shoulder Crest
    const tier2PauldronGeo = track(
      new THREE.SphereGeometry(0.078, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
    );
    tier2PauldronGeo.scale(0.92, 0.85, 1.04);
    const tier2Pauldron = makeMesh(tier2PauldronGeo, mats.adamantiumPlates);
    tier2Pauldron.position.set(side * 0.036, 0.025, 0);
    tier2Pauldron.rotation.z = side * -0.45;
    armPivot.add(tier2Pauldron);
    tier2Parts.push(tier2Pauldron);
    registerExplodable(tier2Pauldron, side * 0.18, 0.09, 0);

    // Anatomical Upper Arm (Deltoid Insertion -> Bicep/Tricep -> Elbow)
    const upperArmGeo = track(
      makeAnatomicalLathe(
        [
          [0.039, -0.28], // Elbow
          [0.049, -0.19], // Lower bicep
          [0.054, -0.12], // Mid bicep/tricep swell
          [0.048, -0.04], // Upper arm insertion
        ],
        0.92,
        1.04,
        20,
        14,
      ),
    );
    const upperArmCore = makeMesh(upperArmGeo, mats.obsidianFrame);
    upperArmCore.position.set(side * 0.012, 0, 0);
    armPivot.add(upperArmCore);

    // Outer Bicep/Tricep Sculpted Armor Sleeve
    const bicepSleeveGeo = track(
      makeAnatomicalLathe(
        [
          [0.045, -0.235],
          [0.055, -0.155],
          [0.058, -0.09],
        ],
        0.98,
        1.08,
        18,
        10,
        side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42,
        Math.PI * 1.15,
      ),
    );
    const bicepSleeve = makeMesh(bicepSleeveGeo, mats.adamantiumPlates);
    bicepSleeve.position.set(side * 0.014, 0, 0);
    armPivot.add(bicepSleeve);
    registerExplodable(bicepSleeve, side * 0.09, 0, 0.04);

    // Rounded Elbow Joint
    const elbowGeo = track(new THREE.SphereGeometry(0.041, 16, 14));
    const elbow = makeMesh(elbowGeo, mats.obsidianFrame);
    elbow.position.set(side * 0.012, -0.285, 0);
    armPivot.add(elbow);

    // Natural Human Forearm Pivot (relaxed 16° bend)
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(side * 0.012, -0.285, 0);
    forearmPivot.rotation.x = -0.28;
    armPivot.add(forearmPivot);

    const forearmGeo = track(
      makeAnatomicalLathe(
        [
          [0.028, -0.26], // Slim wrist
          [0.036, -0.17], // Mid distal forearm
          [0.048, -0.07], // Brachioradialis muscle swell
          [0.040, 0.0],   // Elbow crease
        ],
        0.94,
        1.05,
        20,
        14,
      ),
    );
    const forearmCore = makeMesh(forearmGeo, mats.obsidianFrame);
    forearmPivot.add(forearmCore);

    // Sculpted Tapered Forearm Gauntlet Shell
    const gauntletGeo = track(
      makeAnatomicalLathe(
        [
          [0.033, -0.24],
          [0.042, -0.15],
          [0.052, -0.06],
        ],
        1.02,
        1.08,
        18,
        10,
        side > 0 ? -Math.PI * 0.45 : Math.PI * 0.35,
        Math.PI * 1.2,
      ),
    );
    const gauntlet = makeMesh(gauntletGeo, mats.adamantiumArmor);
    forearmPivot.add(gauntlet);
    registerExplodable(gauntlet, side * 0.09, 0, 0.07);

    // Tier 2 Forearm Harmonic Emitter Filament
    const emitterGeo = track(new THREE.CapsuleGeometry(0.005, 0.13, 4, 8));
    const emitter = makeMesh(emitterGeo, mats.conduitEmitter, false);
    emitter.castShadow = false;
    emitter.position.set(side * 0.046, -0.145, 0.014);
    forearmPivot.add(emitter);
    tier2Parts.push(emitter);

    // Tier 4 Sleek Forearm Fin
    const finBladeGeo = track(
      makeBeveledCurve(
        [
          [0, -0.09],
          [0.016, -0.04],
          [0.020, 0.09],
          [0, 0.075],
        ],
        0.009,
        0.003,
      ),
    );
    finBladeGeo.rotateY(Math.PI / 2);
    const finBlade = makeMesh(finBladeGeo, mats.titaniumTrim);
    finBlade.position.set(side * 0.052, -0.145, -0.01);
    forearmPivot.add(finBlade);
    tier4Parts.push(finBlade);

    // Sculpted Human Hand (relaxed curve turning inward toward thigh)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.275, 0.005);
    handGroup.rotation.y = side * -0.18;
    forearmPivot.add(handGroup);

    const palmGeo = track(new THREE.SphereGeometry(0.036, 16, 12));
    palmGeo.scale(0.45, 1.08, 0.85);
    const palm = makeMesh(palmGeo, mats.adamantiumPlates);
    handGroup.add(palm);

    for (let f = 0; f < 4; f++) {
      const fLen = f === 1 || f === 2 ? 0.046 : 0.040;
      const fGeo = track(new THREE.CapsuleGeometry(0.005, fLen, 4, 8));
      const finger = makeMesh(fGeo, mats.adamantiumArmor);
      finger.position.set(side * -0.005, -0.052, -0.018 + f * 0.013);
      finger.rotation.z = side * 0.24;
      finger.rotation.x = 0.08;
      handGroup.add(finger);
    }

    const thumbGeo = track(new THREE.CapsuleGeometry(0.006, 0.032, 4, 8));
    const thumb = makeMesh(thumbGeo, mats.adamantiumArmor);
    thumb.position.set(side * -0.01, -0.018, 0.028);
    thumb.rotation.x = 0.42;
    thumb.rotation.z = side * 0.22;
    handGroup.add(thumb);

    armPivot.rotation.z = side * 0.11;
    armPivot.rotation.x = 0.04;
    return { armPivot, forearmPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torsoGroup.add(leftArm.armPivot);
  torsoGroup.add(rightArm.armPivot);

  // =========================================================
  // 5. GROUNDING PEDESTAL & SOFT CONTACT SHADOW (y = 0)
  // =========================================================
  const pedestalGeo = track(new THREE.CylinderGeometry(0.88, 0.94, 0.04, 48));
  const pedestal = new THREE.Mesh(pedestalGeo, mats.pedestalSurface);
  pedestal.position.set(0, -0.02, 0);
  pedestal.receiveShadow = true;
  root.add(pedestal);

  const shadowPlaneGeo = track(new THREE.PlaneGeometry(1.15, 1.15));
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, mats.contactShadow);
  shadowPlane.position.set(0, 0.002, 0.02);
  root.add(shadowPlane);

  const setTierVisibility = (tier: 1 | 2 | 3 | 4) => {
    tier2Parts.forEach((o) => {
      o.visible = tier >= 2;
    });
    tier3Parts.forEach((o) => {
      o.visible = tier >= 3;
    });
    tier4Parts.forEach((o) => {
      o.visible = tier >= 4;
    });
  };

  const setExplodeAmount = (amount: number) => {
    const t = Math.min(1, Math.max(0, amount));
    for (let i = 0; i < explodables.length; i++) {
      const item = explodables[i];
      item.object.position.set(
        item.restPos.x + item.explodeDelta.x * t,
        item.restPos.y + item.explodeDelta.y * t,
        item.restPos.z + item.explodeDelta.z * t,
      );
    }
  };

  setTierVisibility(1);

  return {
    root,
    bodyPivot,
    torsoGroup,
    headPivot,
    jawPivot,
    leftArmPivot: leftArm.armPivot,
    rightArmPivot: rightArm.armPivot,
    leftForearmPivot: leftArm.forearmPivot,
    rightForearmPivot: rightArm.forearmPivot,
    sternumLightAnchor,
    tier2Parts,
    tier3Parts,
    tier4Parts,
    explodables,
    geometries,
    setTierVisibility,
    setExplodeAmount,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
