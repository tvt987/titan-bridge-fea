import * as THREE from 'three';
import { DisposableRegistry } from './proceduralPbrFoundry';
import { dampValue, dampVector3 } from './studioStageRuntime';
import {
  evaluateBridgeChoreography,
  type BridgeScenarioPhaseId,
} from '../engine/bridgeActivityDirector';

export interface DeckDisplacementSample {
  readonly yDrop: number;
  readonly twistRad: number;
}

export type SampleDeckFn = (spanU: number, animSec: number) => DeckDisplacementSample;

export interface LivingBridgeActorsConfig {
  readonly scene: THREE.Scene;
  readonly halfSpan: number;
  readonly worldSpan: number;
  readonly deckY: number;
  readonly deckDepth: number;
  readonly deckWidth: number;
  readonly pylonTopY: number;
  readonly concreteMat: THREE.MeshStandardMaterial;
  readonly titaniumMat: THREE.MeshStandardMaterial;
  readonly reg: DisposableRegistry;
}

export interface LivingBridgeUpdateInput {
  readonly dt: number;
  readonly animSec: number;
  readonly phase: BridgeScenarioPhaseId;
  readonly phaseElapsedSec: number;
  readonly motionPaused: boolean;
  readonly cutawayEnabled: boolean;
  readonly cutawayCenterX: number;
  readonly sampleDeck: SampleDeckFn;
}

export interface LivingBridgeTelemetryOutput {
  readonly trainCenterX: number;
  readonly trainSpanU: number;
  readonly loadWaveIntensity: number;
  readonly droneWorldPos: readonly [number, number, number];
  readonly engineerWorldPos: readonly [number, number, number];
}

interface TrainUnit {
  readonly group: THREE.Group;
  readonly offsetAlongTrack: number;
}

interface HeavyTruckUnit {
  readonly group: THREE.Group;
  readonly beaconMat: THREE.MeshStandardMaterial;
  readonly laneZ: number;
  x: number;
  readonly baseSpeed: number;
}

interface GustStreakUnit {
  readonly mesh: THREE.Mesh;
  readonly baseX: number;
  readonly baseY: number;
  readonly phaseOffset: number;
  readonly speed: number;
}

export interface LivingBridgeActorsHandle {
  readonly rootGroup: THREE.Group;
  readonly engineerWorldPos: readonly [number, number, number];
  readonly droneGroup: THREE.Group;
  readonly surveyVesselGroup: THREE.Group;
  readonly trainUnits: readonly TrainUnit[];
  readonly heavyTrucks: readonly HeavyTruckUnit[];
  readonly loadWaveGroup: THREE.Group;
  readonly loadWaveRings: readonly THREE.Mesh[];
  readonly loadWaveRingMat: THREE.MeshBasicMaterial;
  readonly loadWaveArcMat: THREE.MeshBasicMaterial;
  readonly pantographSparkMat: THREE.MeshBasicMaterial;
  readonly engineerBodyGroup: THREE.Group;
  readonly engineerHeadGroup: THREE.Group;
  readonly engineerLeftArm: THREE.Group;
  readonly engineerRightArm: THREE.Group;
  readonly tabletScreenMat: THREE.MeshStandardMaterial;
  readonly theodoliteHeadGroup: THREE.Group;
  readonly laserCoreMesh: THREE.Mesh;
  readonly laserGlowMesh: THREE.Mesh;
  readonly laserCoreMat: THREE.MeshBasicMaterial;
  readonly laserGlowMat: THREE.MeshBasicMaterial;
  readonly laserReticleGroup: THREE.Group;
  readonly droneRotors: readonly THREE.Object3D[];
  readonly droneStrobeMat: THREE.MeshBasicMaterial;
  readonly droneGimbalGroup: THREE.Group;
  readonly lidarFanMesh: THREE.Mesh;
  readonly lidarFanMat: THREE.MeshBasicMaterial;
  readonly lidarSweepBar: THREE.Mesh;
  readonly surveyRadarBar: THREE.Object3D;
  readonly surveyBeaconMat: THREE.MeshStandardMaterial;
  readonly gustStreaks: readonly GustStreakUnit[];
  readonly gustStreakMat: THREE.MeshBasicMaterial;
  readonly tmdHaloRing: THREE.Mesh;
  readonly tmdHaloMat: THREE.MeshBasicMaterial;
  // Mutable runtime state (zero allocations per frame)
  trainLeadX: number;
  lastPhase: BridgeScenarioPhaseId;
  readonly dronePos: THREE.Vector3;
  readonly droneTargetPos: THREE.Vector3;
  readonly droneLookTarget: THREE.Vector3;
  readonly laserOriginWorld: THREE.Vector3;
  readonly laserTargetWorld: THREE.Vector3;
  readonly scratchA: THREE.Vector3;
  readonly scratchB: THREE.Vector3;
  readonly scratchC: THREE.Vector3;
  readonly scratchQuat: THREE.Quaternion;
  readonly scratchEuler: THREE.Euler;
  readonly halfSpan: number;
  readonly worldSpan: number;
  readonly deckY: number;
  readonly deckDepth: number;
  readonly pylonTopY: number;
  readonly telemetryOut: {
    trainCenterX: number;
    trainSpanU: number;
    loadWaveIntensity: number;
    droneWorldPos: [number, number, number];
    engineerWorldPos: [number, number, number];
  };
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const TRAIN_TRACK_Z = 1.78;
// Lower-right foreground Norwegian granite cliffside survey promontory (clean framing in FJORD_SPAN!)
const SURVEY_PLATFORM_POS: readonly [number, number, number] = [-41.7, 20.8, 90.4];
const THEODOLITE_LOCAL_POS: readonly [number, number, number] = [-1.15, 2.02, -0.52];

function createGraniteOutcropGeometry(): THREE.BufferGeometry {
  // Multi-tier chamfered fjord rock promontory rising smoothly from seafloor to platform base
  const geo = new THREE.CylinderGeometry(3.55, 7.4, 23.0, 9, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const hNorm = (y + 11.5) / 23.0;
    const facet = 1.0 + 0.16 * Math.sin(ang * 3.0 + hNorm * 4.2) + 0.09 * Math.cos(ang * 5.0 - hNorm * 3.0);
    // Bias wider flare toward +X/+Z bottom-right corner so rock looks anchored to coastal headland
    const cornerFlare = (1.0 - hNorm) * 1.4;
    pos.setX(i, x * facet + cornerFlare * 0.85);
    pos.setZ(i, z * facet + cornerFlare * 0.72);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLidarFanGeometry(length: number, halfWidth: number): THREE.BufferGeometry {
  // Crisp volumetric triangular fan extending along +Z from drone gimbal aperture
  const positions = new Float32Array([
    0, 0, 0,
    -halfWidth, -halfWidth * 0.28, length,
    halfWidth, -halfWidth * 0.28, length,
    0, 0, 0,
    -halfWidth * 0.75, halfWidth * 0.28, length,
    halfWidth * 0.75, halfWidth * 0.28, length,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedStructuralEngineer(reg: DisposableRegistry): {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  tabletScreenMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials (emissive self-lit highlights with zero dynamic point lights)
  const skinMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f2c6a0',
      emissive: new THREE.Color('#3b2112'),
      emissiveIntensity: 0.12,
      roughness: 0.54,
      metalness: 0.02,
    }),
  );
  const hairMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.78, metalness: 0.04 }),
  );
  const scleraMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.28,
      roughness: 0.2,
    }),
  );
  const irisMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#172554', roughness: 0.18, metalness: 0.1 }),
  );
  const catchlightMat = reg.track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const browMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#382317', roughness: 0.8 }),
  );
  const mouthMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#b84c48', roughness: 0.48 }),
  );
  const helmetMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: new THREE.Color('#713f12'),
      emissiveIntensity: 0.14,
      roughness: 0.24,
      metalness: 0.12,
    }),
  );
  const headlampMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );
  const jacketMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.62, metalness: 0.08 }),
  );
  const vestMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#a3e635',
      emissive: new THREE.Color('#4d7c0f'),
      emissiveIntensity: 0.22,
      roughness: 0.44,
      metalness: 0.06,
    }),
  );
  const reflectiveMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: new THREE.Color('#cbd5e1'),
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.68,
    }),
  );
  const pantsMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78, metalness: 0.04 }),
  );
  const bootMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.68, metalness: 0.12 }),
  );
  const tabletBodyMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.62 }),
  );
  const tabletScreenMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 2.1,
      roughness: 0.14,
    }),
  );

  // Legs & Steel-Toe Boots (planted firmly at y = 0)
  const bootGeo = reg.track(new THREE.BoxGeometry(0.26, 0.22, 0.44));
  const legGeo = reg.track(new THREE.CylinderGeometry(0.145, 0.125, 1.38, 10));
  for (const xSign of [-1, 1]) {
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(xSign * 0.22, 0.11, 0.06);
    boot.castShadow = true;
    root.add(boot);

    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(xSign * 0.22, 0.88, 0);
    leg.castShadow = true;
    root.add(leg);
  }

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.74, 0.26, 0.4)), pantsMat);
  pelvis.position.set(0, 1.56, 0);
  bodyGroup.add(pelvis);

  // Tailored Nordic Weatherproof Jacket + High-Vis Reflective Safety Vest
  const torso = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.42, 0.36, 1.06, 12)), jacketMat);
  torso.scale.set(1.04, 1.0, 0.66);
  torso.position.set(0, 2.16, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const vest = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.45, 0.39, 0.94, 12)), vestMat);
  vest.scale.set(1.04, 1.0, 0.7);
  vest.position.set(0, 2.14, 0.01);
  vest.castShadow = true;
  bodyGroup.add(vest);

  // Crisp Twin Horizontal + Vertical High-Vis Reflective Safety Stripes
  const stripeHGeo = reg.track(new THREE.CylinderGeometry(0.462, 0.428, 0.11, 12));
  const stripeH1 = new THREE.Mesh(stripeHGeo, reflectiveMat);
  stripeH1.scale.set(1.04, 1.0, 0.71);
  stripeH1.position.set(0, 1.94, 0.01);
  const stripeH2 = new THREE.Mesh(stripeHGeo, reflectiveMat);
  stripeH2.scale.set(1.06, 1.0, 0.72);
  stripeH2.position.set(0, 2.28, 0.01);
  bodyGroup.add(stripeH1, stripeH2);

  for (const xSign of [-1, 1]) {
    const vStrap = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.11, 0.82, 0.62)), reflectiveMat);
    vStrap.position.set(xSign * 0.2, 2.22, 0.01);
    bodyGroup.add(vStrap);
  }

  // Collar & Neck
  const collar = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 10)), jacketMat);
  collar.position.set(0, 2.71, 0);
  const neck = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10)), skinMat);
  neck.position.set(0, 2.82, 0);
  bodyGroup.add(collar, neck);

  // Head Group (100% OPEN, BRIGHT, EXPRESSIVE +Z FACE — hair tilted strictly backward!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.08, 0);
  bodyGroup.add(headGroup);

  const headR = 0.35;
  const cranium = new THREE.Mesh(reg.track(new THREE.SphereGeometry(headR, 18, 14)), skinMat);
  cranium.scale.set(0.95, 1.04, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Hair dome strictly tilted backward (thetaLength <= PI * 0.46, rotation.x = -0.62, z = -0.09)
  const hairDome = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(headR * 1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46)),
    hairMat,
  );
  hairDome.rotation.x = -0.62;
  hairDome.position.set(0, 0.04, -0.09);
  headGroup.add(hairDome);

  // Rear nape hair cap (strictly behind Z < 0)
  const hairBack = new THREE.Mesh(reg.track(new THREE.SphereGeometry(headR * 0.86, 12, 10)), hairMat);
  hairBack.position.set(0, -0.04, -0.15);
  headGroup.add(hairBack);

  // Ears
  const earGeo = reg.track(new THREE.SphereGeometry(0.072, 8, 8));
  for (const xSign of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.55, 1.15, 0.72);
    ear.position.set(xSign * (headR * 0.94), -0.01, -0.01);
    headGroup.add(ear);
  }

  // Distinct 3D Eyes: White Sclera + Dark Iris + Bright White Catchlight
  const scleraGeo = reg.track(new THREE.SphereGeometry(0.064, 10, 8));
  const irisGeo = reg.track(new THREE.SphereGeometry(0.039, 10, 8));
  const catchGeo = reg.track(new THREE.SphereGeometry(0.015, 6, 6));
  const browGeo = reg.track(new THREE.BoxGeometry(0.11, 0.028, 0.028));

  for (const xSign of [-1, 1]) {
    const ex = xSign * 0.125;
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(ex, 0.025, headR * 0.84);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, 0.025, headR * 0.94);
    headGroup.add(iris);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(ex + 0.016, 0.042, headR * 1.03);
    headGroup.add(catchlight);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(ex, 0.11, headR * 0.89);
    brow.rotation.z = -xSign * 0.12;
    headGroup.add(brow);
  }

  // Sculpted 3D Nose
  const nose = new THREE.Mesh(reg.track(new THREE.ConeGeometry(0.042, 0.11, 8)), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.03, headR * 0.96);
  headGroup.add(nose);

  // Expressive Warm Smiling Mouth (upward arc)
  const smile = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.082, 0.018, 6, 14, Math.PI)),
    mouthMat,
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.105, headR * 0.87);
  headGroup.add(smile);

  // Crisp Scandinavian Yellow Civil Safety Hard Hat (perched high & tilted back so face stays 100% open!)
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.13, -0.03);
  helmetGroup.rotation.x = -0.2;
  headGroup.add(helmetGroup);

  const helmetCrown = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(headR * 1.18, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    helmetMat,
  );
  helmetCrown.castShadow = true;
  helmetGroup.add(helmetCrown);

  const helmetRidge = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.11, 0.1, 0.62)), helmetMat);
  helmetRidge.position.set(0, headR * 1.14, 0);
  helmetGroup.add(helmetRidge);

  const helmetBrim = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.46, 0.48, 0.045, 18)), helmetMat);
  helmetBrim.scale.set(0.98, 1.0, 1.16);
  helmetBrim.position.set(0, 0.02, 0.06);
  helmetGroup.add(helmetBrim);

  const headlamp = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.16, 0.09, 0.08)), headlampMat);
  headlamp.position.set(0, 0.17, 0.42);
  helmetGroup.add(headlamp);

  // Articulated Left Arm holding Illuminated Rugged FEA Field Tablet
  const leftArm = new THREE.Group();
  leftArm.position.set(0.52, 2.52, 0.02);
  bodyGroup.add(leftArm);

  const upperArmGeo = reg.track(new THREE.CylinderGeometry(0.115, 0.1, 0.58, 10));
  const foreArmGeo = reg.track(new THREE.CylinderGeometry(0.095, 0.082, 0.54, 10));
  const handGeo = reg.track(new THREE.SphereGeometry(0.085, 10, 8));

  const lUpper = new THREE.Mesh(upperArmGeo, jacketMat);
  lUpper.position.set(0.04, -0.25, 0.06);
  lUpper.rotation.x = -0.42;
  lUpper.rotation.z = 0.15;
  leftArm.add(lUpper);

  const lFore = new THREE.Mesh(foreArmGeo, jacketMat);
  lFore.position.set(0.02, -0.45, 0.36);
  lFore.rotation.x = -1.25;
  leftArm.add(lFore);

  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.set(-0.02, -0.48, 0.64);
  leftArm.add(lHand);

  // Illuminated Rugged FEA Tablet
  const tabletGroup = new THREE.Group();
  tabletGroup.position.set(-0.04, -0.39, 0.72);
  tabletGroup.rotation.set(-0.55, 0.18, 0.06);
  leftArm.add(tabletGroup);

  const tabletCase = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.56, 0.4, 0.055)), tabletBodyMat);
  const tabletScreen = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(0.46, 0.3)), tabletScreenMat);
  tabletScreen.position.z = 0.032;
  tabletGroup.add(tabletCase, tabletScreen);

  // Articulated Right Arm adjusting the Tripod Laser Theodolite
  const rightArm = new THREE.Group();
  rightArm.position.set(-0.52, 2.52, 0.02);
  bodyGroup.add(rightArm);

  const rUpper = new THREE.Mesh(upperArmGeo, jacketMat);
  rUpper.position.set(-0.06, -0.22, 0.14);
  rUpper.rotation.x = -0.78;
  rUpper.rotation.z = -0.18;
  rightArm.add(rUpper);

  const rFore = new THREE.Mesh(foreArmGeo, jacketMat);
  rFore.position.set(-0.14, -0.34, 0.5);
  rFore.rotation.x = -1.38;
  rFore.rotation.y = 0.16;
  rightArm.add(rFore);

  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.set(-0.18, -0.36, 0.78);
  rightArm.add(rHand);

  return { root, bodyGroup, headGroup, leftArm, rightArm, tabletScreenMat };
}

function buildSurveyPlatformAndTheodolite(
  rootGroup: THREE.Group,
  concreteMat: THREE.MeshStandardMaterial,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  engineerBodyGroup: THREE.Group;
  engineerHeadGroup: THREE.Group;
  engineerLeftArm: THREE.Group;
  engineerRightArm: THREE.Group;
  tabletScreenMat: THREE.MeshStandardMaterial;
  theodoliteHeadGroup: THREE.Group;
  laserOriginWorld: THREE.Vector3;
} {
  const stationGroup = new THREE.Group();
  stationGroup.position.set(SURVEY_PLATFORM_POS[0], SURVEY_PLATFORM_POS[1], SURVEY_PLATFORM_POS[2]);
  rootGroup.add(stationGroup);

  const graniteMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#425264', roughness: 0.9, metalness: 0.05 }),
  );
  const deckSteelMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e2c42', roughness: 0.56, metalness: 0.62 }),
  );
  const safetyYellowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: new THREE.Color('#713f12'),
      emissiveIntensity: 0.18,
      roughness: 0.34,
      metalness: 0.38,
    }),
  );
  const darkMetalMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.72 }),
  );
  const tripodLegMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.32, metalness: 0.45 }),
  );
  const emeraldLensMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 3.0,
      roughness: 0.12,
    }),
  );
  const consoleGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 1.9,
      roughness: 0.18,
    }),
  );

  // 1. Sculpted Granite Cliff Promontory Outcrop reaching cleanly into the fjord water
  const rockMesh = new THREE.Mesh(reg.track(createGraniteOutcropGeometry()), graniteMat);
  rockMesh.position.set(0.75, -11.9, 0.55);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  stationGroup.add(rockMesh);

  // Crisp waterline surf foam ring around granite base at world y = 0.14 (local y = -20.66)
  const foamRing = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(6.6, 8.1, 20)),
    reg.track(new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.52, depthWrite: false })),
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(1.5, -SURVEY_PLATFORM_POS[1] + 0.14, 1.2);
  stationGroup.add(foamRing);

  // 2. Concrete Foundation Plinth + Cantilevered Titanium-Steel Observation Deck
  const plinth = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.2, 1.15, 4.1)), concreteMat);
  plinth.position.set(0.25, -0.78, 0.15);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  stationGroup.add(plinth);

  const deckPlate = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.9, 0.28, 4.5)), deckSteelMat);
  deckPlate.position.set(0, -0.14, 0);
  deckPlate.receiveShadow = true;
  stationGroup.add(deckPlate);

  const deckTrim = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.04, 0.14, 4.64)), safetyYellowMat);
  deckTrim.position.set(0, -0.22, 0);
  stationGroup.add(deckTrim);

  // Diagonal Structural Cantilever Braces into Rock Outcrop
  const strutGeo = reg.track(new THREE.BoxGeometry(0.22, 2.8, 0.22));
  for (const xPos of [-2.2, 0.0, 2.2]) {
    const strut = new THREE.Mesh(strutGeo, titaniumMat);
    strut.position.set(xPos, -1.55, -1.45);
    strut.rotation.x = 0.46;
    stationGroup.add(strut);
  }

  // High-Vis Safety Guardrails (along fjord-facing -Z edge and left -X edge; camera side open!)
  const postGeo = reg.track(new THREE.CylinderGeometry(0.055, 0.055, 1.12, 8));
  const postCoords: readonly [number, number][] = [
    [-2.85, -2.15],
    [-1.4, -2.15],
    [0.05, -2.15],
    [1.5, -2.15],
    [2.85, -2.15],
    [-2.85, -0.6],
    [-2.85, 0.95],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(postGeo, safetyYellowMat);
    post.position.set(px, 0.56, pz);
    stationGroup.add(post);
  }
  const railBackTop = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.76, 0.08, 0.08)), safetyYellowMat);
  railBackTop.position.set(0, 1.08, -2.15);
  const railBackMid = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.76, 0.06, 0.06)), safetyYellowMat);
  railBackMid.position.set(0, 0.58, -2.15);
  const railLeftTop = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.08, 0.08, 3.16)), safetyYellowMat);
  railLeftTop.position.set(-2.85, 1.08, -0.6);
  stationGroup.add(railBackTop, railBackMid, railLeftTop);

  // Illuminated Field Telemetry Console & Anemometer Mast on far-right corner
  const consoleStand = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.95, 1.42, 0.65)), darkMetalMat);
  consoleStand.position.set(2.2, 0.71, -1.35);
  consoleStand.rotation.y = -0.58;
  stationGroup.add(consoleStand);

  const consoleScreen = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(0.76, 0.44)), consoleGlowMat);
  consoleScreen.position.set(1.94, 1.24, -1.16);
  consoleScreen.rotation.set(-0.34, -0.58, 0);
  stationGroup.add(consoleScreen);

  const weatherMast = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.05, 0.075, 3.4, 8)), titaniumMat);
  weatherMast.position.set(2.55, 1.7, -1.85);
  const mastBeacon = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.14, 10, 8)), emeraldLensMat);
  mastBeacon.position.set(2.55, 3.46, -1.85);
  stationGroup.add(weatherMast, mastBeacon);

  // 3. Sculpted 3D Structural Engineer standing prominently facing 3/4 toward camera & theodolite
  const engineer = buildSculptedStructuralEngineer(reg);
  engineer.root.position.set(0.52, 0.0, 0.12);
  // Facing camera-left (-0.72 rad puts +Z face 3/4 toward camera (-64, 29, 112) & tripod!)
  engineer.root.rotation.y = -0.72;
  stationGroup.add(engineer.root);

  // 4. Precision Tripod Laser Theodolite Station
  const tripodGroup = new THREE.Group();
  tripodGroup.position.set(THEODOLITE_LOCAL_POS[0], 0, THEODOLITE_LOCAL_POS[2]);
  stationGroup.add(tripodGroup);

  const apexY = THEODOLITE_LOCAL_POS[1] - 0.18;
  const legSpread = 0.78;
  const legLen = Math.hypot(legSpread, apexY);
  const tripodLegGeo = reg.track(new THREE.CylinderGeometry(0.045, 0.038, legLen, 8));
  const pApex = new THREE.Vector3(0, apexY, 0);
  const pFoot = new THREE.Vector3();
  const dir = new THREE.Vector3();

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    pFoot.set(Math.cos(a) * legSpread, 0, Math.sin(a) * legSpread);
    dir.subVectors(pApex, pFoot);
    const legMesh = new THREE.Mesh(tripodLegGeo, tripodLegMat);
    legMesh.position.copy(pFoot).addScaledVector(dir, 0.5);
    legMesh.quaternion.setFromUnitVectors(UP_AXIS, dir.normalize());
    legMesh.castShadow = true;
    tripodGroup.add(legMesh);
  }

  const tribrach = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.26, 0.3, 0.14, 12)), darkMetalMat);
  tribrach.position.y = apexY + 0.05;
  tripodGroup.add(tribrach);

  // Rotating Theodolite Optical & Laser Head
  const theodoliteHeadGroup = new THREE.Group();
  theodoliteHeadGroup.position.set(0, THEODOLITE_LOCAL_POS[1], 0);
  tripodGroup.add(theodoliteHeadGroup);

  const yokeL = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.09, 0.42, 0.24)), tripodLegMat);
  yokeL.position.set(-0.2, 0.04, 0);
  const yokeR = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.09, 0.42, 0.24)), tripodLegMat);
  yokeR.position.set(0.2, 0.04, 0);
  const barrel = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.13, 0.15, 0.62, 12)), darkMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.08, 0.06);
  const emeraldEmitter = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12)), emeraldLensMat);
  emeraldEmitter.rotation.x = Math.PI / 2;
  emeraldEmitter.position.set(0, 0.08, 0.38);
  const statusDisplay = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.22, 0.14, 0.04)), consoleGlowMat);
  statusDisplay.position.set(0, -0.05, -0.14);
  theodoliteHeadGroup.add(yokeL, yokeR, barrel, emeraldEmitter, statusDisplay);

  const laserOriginWorld = new THREE.Vector3(
    SURVEY_PLATFORM_POS[0] + THEODOLITE_LOCAL_POS[0],
    SURVEY_PLATFORM_POS[1] + THEODOLITE_LOCAL_POS[1] + 0.08,
    SURVEY_PLATFORM_POS[2] + THEODOLITE_LOCAL_POS[2],
  );

  return {
    engineerBodyGroup: engineer.bodyGroup,
    engineerHeadGroup: engineer.headGroup,
    engineerLeftArm: engineer.leftArm,
    engineerRightArm: engineer.rightArm,
    tabletScreenMat: engineer.tabletScreenMat,
    theodoliteHeadGroup,
    laserOriginWorld,
  };
}

function buildArticulatedFreightTrain(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  trainUnits: TrainUnit[];
  pantographSparkMat: THREE.MeshBasicMaterial;
} {
  const trainUnits: TrainUnit[] = [];

  const locoNavyMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#0f294a', roughness: 0.34, metalness: 0.56 }),
  );
  const locoRedMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.28 }),
  );
  const roofSilverMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3, metalness: 0.65 }),
  );
  const bogieMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7, metalness: 0.55 }),
  );
  const warmWinMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: 2.35,
      roughness: 0.16,
    }),
  );
  const headlightMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#fff7d6'),
      emissiveIntensity: 3.4,
      roughness: 0.12,
    }),
  );
  const headlightBeamMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const tailLightMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#ef4444'),
      emissiveIntensity: 3.0,
      roughness: 0.2,
    }),
  );
  const pantographSparkMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // 0. Lead Aerodynamic High-Speed Nordic Electric Locomotive
  const locoGroup = new THREE.Group();
  const locoChassis = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.2, 0.32, 1.06)), bogieMat);
  locoChassis.position.y = 0.22;
  const locoBody = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.8, 1.15, 1.1)), locoNavyMat);
  locoBody.position.set(-0.1, 0.94, 0);
  locoBody.castShadow = true;
  const locoStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.86, 0.3, 1.14)), locoRedMat);
  locoStripe.position.set(-0.1, 0.82, 0);
  const locoRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.5, 0.2, 0.96)), roofSilverMat);
  locoRoof.position.set(-0.15, 1.6, 0);

  // Aerodynamic Sloped Nose Cone (+X forward!)
  const noseWedge = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.42, 0.62, 1.12, 6)), locoRedMat);
  noseWedge.rotation.z = -Math.PI / 2;
  noseWedge.scale.set(1.0, 1.0, 1.15);
  noseWedge.position.set(2.55, 0.78, 0);
  const cabWindow = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.75, 0.42, 1.04)), warmWinMat);
  cabWindow.position.set(1.88, 1.22, 0);
  const sideWinStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.6, 0.28, 1.15)), warmWinMat);
  sideWinStrip.position.set(-0.35, 1.2, 0);

  // Twin Blazing Headlights + Subtle Volumetric Light Cones
  const hlGeo = reg.track(new THREE.SphereGeometry(0.11, 8, 8));
  const beamGeo = reg.track(new THREE.ConeGeometry(0.68, 4.6, 10, 1, true));
  beamGeo.rotateZ(Math.PI / 2);
  for (const zSign of [-1, 1]) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(2.96, 0.62, zSign * 0.34);
    locoGroup.add(hl);

    const beam = new THREE.Mesh(beamGeo, headlightBeamMat);
    beam.position.set(5.25, 0.56, zSign * 0.34);
    locoGroup.add(beam);
  }

  // Sculpted Roof Diamond Pantograph + Electric Catenary Spark
  const pantoBase = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.85, 0.14, 0.62)), titaniumMat);
  pantoBase.position.set(-0.85, 1.74, 0);
  const pantoArmA = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.95, 0.06, 0.08)), titaniumMat);
  pantoArmA.position.set(-0.65, 2.04, 0);
  pantoArmA.rotation.z = 0.55;
  const pantoArmB = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.95, 0.06, 0.08)), titaniumMat);
  pantoArmB.position.set(-0.65, 2.48, 0);
  pantoArmB.rotation.z = -0.55;
  const pantoShoe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.14, 0.06, 0.96)), titaniumMat);
  pantoShoe.position.set(-1.02, 2.74, 0);
  const sparkMesh = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.19, 8, 8)), pantographSparkMat);
  sparkMesh.position.set(-1.02, 2.78, 0);
  locoGroup.add(
    locoChassis,
    locoBody,
    locoStripe,
    locoRoof,
    noseWedge,
    cabWindow,
    sideWinStrip,
    pantoBase,
    pantoArmA,
    pantoArmB,
    pantoShoe,
    sparkMesh,
  );
  rootGroup.add(locoGroup);
  trainUnits.push({ group: locoGroup, offsetAlongTrack: 0 });

  // 1..4. Four Articulated Intermodal Freight Cars with Distinct Nordic Container Livery
  const cargoColors = ['#0284c7', '#ea580c', '#0d9488', '#eab308'];
  const flatGeo = reg.track(new THREE.BoxGeometry(4.35, 0.24, 1.04));
  const boxGeo = reg.track(new THREE.BoxGeometry(3.95, 1.12, 1.02));
  const ribGeo = reg.track(new THREE.BoxGeometry(0.14, 1.16, 1.06));
  const markerGeo = reg.track(new THREE.BoxGeometry(0.24, 0.12, 1.08));
  const couplerGeo = reg.track(new THREE.BoxGeometry(0.62, 0.14, 0.24));

  for (let i = 0; i < 4; i++) {
    const carGroup = new THREE.Group();
    const cargoMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: cargoColors[i % cargoColors.length],
        roughness: 0.42,
        metalness: 0.26,
      }),
    );

    const flat = new THREE.Mesh(flatGeo, bogieMat);
    flat.position.y = 0.24;
    const cargo = new THREE.Mesh(boxGeo, cargoMat);
    cargo.position.y = 0.92;
    cargo.castShadow = true;
    const ribA = new THREE.Mesh(ribGeo, roofSilverMat);
    ribA.position.set(-1.1, 0.92, 0);
    const ribB = new THREE.Mesh(ribGeo, roofSilverMat);
    ribB.position.set(1.1, 0.92, 0);
    const sideLamp = new THREE.Mesh(markerGeo, warmWinMat);
    sideLamp.position.set(0, 0.42, 0);
    const coupler = new THREE.Mesh(couplerGeo, titaniumMat);
    coupler.position.set(2.35, 0.28, 0);

    carGroup.add(flat, cargo, ribA, ribB, sideLamp, coupler);
    rootGroup.add(carGroup);
    trainUnits.push({ group: carGroup, offsetAlongTrack: -(5.1 + i * 4.75) });
  }

  // 5. Rear Electric Booster / Telemetry Tail Unit with Glowing Red Tail Lights
  const tailGroup = new THREE.Group();
  const tailChassis = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.1, 0.3, 1.04)), bogieMat);
  tailChassis.position.y = 0.22;
  const tailBody = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.85, 1.08, 1.08)), locoNavyMat);
  tailBody.position.y = 0.9;
  tailBody.castShadow = true;
  const tailStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.9, 0.26, 1.12)), locoRedMat);
  tailStripe.position.y = 0.78;
  const tailWin = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.9, 0.26, 1.13)), warmWinMat);
  tailWin.position.y = 1.16;
  const tailCoupler = new THREE.Mesh(couplerGeo, titaniumMat);
  tailCoupler.position.set(2.2, 0.28, 0);
  for (const zSign of [-1, 1]) {
    const tl = new THREE.Mesh(hlGeo, tailLightMat);
    tl.position.set(-1.98, 0.72, zSign * 0.34);
    tailGroup.add(tl);
  }
  tailGroup.add(tailChassis, tailBody, tailStripe, tailWin, tailCoupler);
  rootGroup.add(tailGroup);
  trainUnits.push({ group: tailGroup, offsetAlongTrack: -(5.1 + 4 * 4.75) });

  return { trainUnits, pantographSparkMat };
}

function buildHeavyConvoyTrucks(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): HeavyTruckUnit[] {
  const trucks: HeavyTruckUnit[] = [];
  const cabMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.32, metalness: 0.38 }),
  );
  const bedMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.58, metalness: 0.45 }),
  );
  const cargoMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.36, metalness: 0.52 }),
  );
  const hlMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#fef08a'),
      emissiveIntensity: 3.0,
    }),
  );

  const cabGeo = reg.track(new THREE.BoxGeometry(1.15, 0.92, 0.76));
  const bedGeo = reg.track(new THREE.BoxGeometry(3.2, 0.26, 0.8));
  const turbineGeo = reg.track(new THREE.CylinderGeometry(0.36, 0.36, 2.75, 10));
  turbineGeo.rotateZ(Math.PI / 2);
  const hlGeo = reg.track(new THREE.BoxGeometry(0.08, 0.14, 0.18));
  const beaconGeo = reg.track(new THREE.SphereGeometry(0.13, 8, 8));

  const startXs = [-14, -27, -40];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const beaconMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 2.8,
        roughness: 0.2,
      }),
    );

    const cab = new THREE.Mesh(cabGeo, cabMat);
    cab.position.set(1.9, 0.56, 0);
    cab.castShadow = true;
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(-0.2, 0.28, 0);
    const cargo = new THREE.Mesh(turbineGeo, i % 2 === 0 ? cargoMat : titaniumMat);
    cargo.position.set(-0.2, 0.74, 0);
    cargo.castShadow = true;
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(1.95, 1.12, 0);
    const hlL = new THREE.Mesh(hlGeo, hlMat);
    hlL.position.set(2.49, 0.38, -0.24);
    const hlR = new THREE.Mesh(hlGeo, hlMat);
    hlR.position.set(2.49, 0.38, 0.24);

    g.add(cab, bed, cargo, beacon, hlL, hlR);
    rootGroup.add(g);
    trucks.push({
      group: g,
      beaconMat,
      laneZ: -1.35,
      x: startXs[i],
      baseSpeed: 6.4,
    });
  }

  return trucks;
}

function buildInspectionDrone(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  droneGroup: THREE.Group;
  rotors: THREE.Object3D[];
  strobeMat: THREE.MeshBasicMaterial;
  gimbalGroup: THREE.Group;
  lidarFanMesh: THREE.Mesh;
  lidarFanMat: THREE.MeshBasicMaterial;
  lidarSweepBar: THREE.Mesh;
} {
  const droneGroup = new THREE.Group();
  droneGroup.scale.setScalar(1.55);
  rootGroup.add(droneGroup);

  const carbonMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.34, metalness: 0.65 }),
  );
  const canopyMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: new THREE.Color('#9a3412'),
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  const rotorDiscMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const strobeMat = reg.track(
    new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
  );
  const portRedMat = reg.track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const stbdGreenMat = reg.track(new THREE.MeshBasicMaterial({ color: '#10b981' }));
  const lidarFanMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Central Hexagonal Carbon Frame + High-Vis Orange Canopy
  const chassis = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.68, 0.58, 0.28, 6)), carbonMat);
  const canopy = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.58, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    canopyMat,
  );
  canopy.scale.set(1.0, 0.72, 1.15);
  canopy.position.y = 0.08;
  const topStrobe = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.14, 8, 8)), strobeMat);
  topStrobe.position.y = 0.56;
  droneGroup.add(chassis, canopy, topStrobe);

  // 4 Quad-Rotor Booms + Motor Pods + Spinning Blades & Motion Discs
  const armGeo = reg.track(new THREE.BoxGeometry(1.45, 0.09, 0.12));
  const podGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 8));
  const bladeGeo = reg.track(new THREE.BoxGeometry(1.12, 0.025, 0.1));
  const discGeo = reg.track(new THREE.CircleGeometry(0.58, 16));
  discGeo.rotateX(-Math.PI / 2);

  const rotors: THREE.Object3D[] = [];
  const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < 4; i++) {
    const ang = angles[i];
    const arm = new THREE.Mesh(armGeo, carbonMat);
    arm.position.set(Math.cos(ang) * 0.68, 0.02, Math.sin(ang) * 0.68);
    arm.rotation.y = -ang;
    droneGroup.add(arm);

    const tipX = Math.cos(ang) * 1.32;
    const tipZ = Math.sin(ang) * 1.32;
    const pod = new THREE.Mesh(podGeo, titaniumMat);
    pod.position.set(tipX, 0.08, tipZ);
    droneGroup.add(pod);

    const navLed = new THREE.Mesh(
      reg.track(new THREE.SphereGeometry(0.075, 6, 6)),
      i < 2 ? stbdGreenMat : portRedMat,
    );
    navLed.position.set(tipX, -0.06, tipZ);
    droneGroup.add(navLed);

    const rotorSpin = new THREE.Group();
    rotorSpin.position.set(tipX, 0.22, tipZ);
    const b1 = new THREE.Mesh(bladeGeo, carbonMat);
    const b2 = new THREE.Mesh(bladeGeo, carbonMat);
    b2.rotation.y = Math.PI / 2;
    const blurDisc = new THREE.Mesh(discGeo, rotorDiscMat);
    rotorSpin.add(b1, b2, blurDisc);
    droneGroup.add(rotorSpin);
    rotors.push(rotorSpin);
  }

  // Landing Skids
  const skidGeo = reg.track(new THREE.BoxGeometry(1.35, 0.06, 0.07));
  for (const zSign of [-1, 1]) {
    const skid = new THREE.Mesh(skidGeo, titaniumMat);
    skid.position.set(0, -0.58, zSign * 0.45);
    droneGroup.add(skid);
  }

  // Underslung Gimbaled Optical + LiDAR Scanner Turret + Translucent Volumetric Cyan Fan
  const gimbalGroup = new THREE.Group();
  gimbalGroup.position.set(0, -0.32, 0);
  droneGroup.add(gimbalGroup);

  const turret = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.24, 10, 8)), carbonMat);
  const lens = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10)), strobeMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.2;
  gimbalGroup.add(turret, lens);

  const lidarFanMesh = new THREE.Mesh(reg.track(createLidarFanGeometry(10.5, 4.4)), lidarFanMat);
  lidarFanMesh.position.z = 0.22;
  gimbalGroup.add(lidarFanMesh);

  const lidarSweepBar = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(6.8, 0.14, 0.14)),
    reg.track(
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  lidarSweepBar.position.set(0, 0, 9.6);
  gimbalGroup.add(lidarSweepBar);

  return { droneGroup, rotors, strobeMat, gimbalGroup, lidarFanMesh, lidarFanMat, lidarSweepBar };
}

function buildNordicSurveyVessel(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  vesselGroup: THREE.Group;
  radarBar: THREE.Object3D;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const vesselGroup = new THREE.Group();
  rootGroup.add(vesselGroup);

  const whiteHullMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.34, metalness: 0.16 }),
  );
  const navyBootMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#122c4f', roughness: 0.42, metalness: 0.35 }),
  );
  const orangeMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#ea580c',
      emissive: new THREE.Color('#7c2d12'),
      emissiveIntensity: 0.15,
      roughness: 0.36,
      metalness: 0.2,
    }),
  );
  const cabinGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 1.85,
      roughness: 0.18,
    }),
  );
  const beaconMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: new THREE.Color('#06b6d4'),
      emissiveIntensity: 2.6,
      roughness: 0.18,
    }),
  );
  const wakeFoamMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Sculpted Flared Survey Hull (+Z forward)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 5.6);
  hullShape.quadraticCurveTo(1.85, 2.8, 1.92, -0.6);
  hullShape.lineTo(1.68, -4.8);
  hullShape.lineTo(-1.68, -4.8);
  hullShape.lineTo(-1.92, -0.6);
  hullShape.quadraticCurveTo(-1.85, 2.8, 0, 5.6);

  const hullGeo = reg.track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 1.35,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    }),
  );
  hullGeo.rotateX(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, whiteHullMat);
  hullMesh.position.y = -0.25;
  hullMesh.castShadow = true;
  vesselGroup.add(hullMesh);

  const bootMesh = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.62, 0.36, 7.6)), navyBootMat);
  bootMesh.position.set(0, 0.16, -0.55);
  const stripeMesh = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.88, 0.34, 6.2)), orangeMat);
  stripeMesh.position.set(0, 0.84, -0.25);

  // Illuminated Nordic Survey Wheelhouse
  const cabin = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.55, 1.48, 3.6)), whiteHullMat);
  cabin.position.set(0, 1.82, 0.35);
  cabin.castShadow = true;
  const cabinWindows = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.64, 0.48, 2.75)), cabinGlowMat);
  cabinWindows.position.set(0, 2.02, 0.62);
  const cabinRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.75, 0.16, 3.85)), orangeMat);
  cabinRoof.position.set(0, 2.62, 0.35);

  // Aft Hydrographic Survey A-Frame Gantry + Towed Sonar Buoy
  for (const xSign of [-1, 1]) {
    const leg = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.16, 2.1, 0.18)), titaniumMat);
    leg.position.set(xSign * 1.15, 1.95, -3.95);
    leg.rotation.x = -0.22;
    vesselGroup.add(leg);
  }
  const gantryTop = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.45, 0.18, 0.22)), titaniumMat);
  gantryTop.position.set(0, 2.95, -4.18);
  const sonarPod = new THREE.Mesh(reg.track(new THREE.CapsuleGeometry(0.28, 0.72, 6, 8)), orangeMat);
  sonarPod.rotation.x = Math.PI / 2;
  sonarPod.position.set(0, 1.48, -3.45);

  // Mast, Spinning Radar Bar & Glowing Cyan Hydrographic Survey Strobe
  const mast = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.08, 0.12, 1.65, 8)), whiteHullMat);
  mast.position.set(0, 3.42, 0.1);
  const radarBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.55, 0.12, 0.18)), titaniumMat);
  radarBar.position.set(0, 3.92, 0.1);
  const beacon = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.2, 8, 8)), beaconMat);
  beacon.position.set(0, 4.35, 0.1);

  // Crisp Twin-V Translucent White Foam Wake Trailing Astern
  const wakeVGeo = reg.track(new THREE.BufferGeometry());
  wakeVGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0.14, 3.2,
        -4.2, 0.14, -14.5,
        -2.4, 0.14, -14.5,
        0, 0.14, 3.2,
        2.4, 0.14, -14.5,
        4.2, 0.14, -14.5,
      ]),
      3,
    ),
  );
  const wakeMesh = new THREE.Mesh(wakeVGeo, wakeFoamMat);

  vesselGroup.add(bootMesh, stripeMesh, cabin, cabinWindows, cabinRoof, gantryTop, sonarPod, mast, radarBar, beacon, wakeMesh);

  return { vesselGroup, radarBar, beaconMat };
}

export function buildLivingBridgeActors(cfg: LivingBridgeActorsConfig): LivingBridgeActorsHandle {
  const { scene, halfSpan, worldSpan, deckY, deckDepth, pylonTopY, concreteMat, titaniumMat, reg } = cfg;
  const rootGroup = new THREE.Group();
  rootGroup.name = 'tvt-living-bridge-actors';
  scene.add(rootGroup);

  // 1. Cliffside Survey Outpost + 3D Structural Engineer + Tripod Laser Theodolite
  const station = buildSurveyPlatformAndTheodolite(rootGroup, concreteMat, titaniumMat, reg);

  // Precision Emerald Laser Beam (core + soft outer sheath) & Pylon Prism Reticle
  const unitBeamGeo = reg.track(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8));
  const unitGlowGeo = reg.track(new THREE.CylinderGeometry(0.22, 0.22, 1.0, 8));
  const laserCoreMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#6ee7b7',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const laserGlowMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const laserCoreMesh = new THREE.Mesh(unitBeamGeo, laserCoreMat);
  const laserGlowMesh = new THREE.Mesh(unitGlowGeo, laserGlowMat);
  rootGroup.add(laserCoreMesh, laserGlowMesh);

  const laserReticleGroup = new THREE.Group();
  const retRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.88, 0.08, 8, 24)),
    laserCoreMat,
  );
  const retDot = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.32, 10, 8)), laserCoreMat);
  laserReticleGroup.add(retRing, retDot);
  rootGroup.add(laserReticleGroup);

  // 2. Articulated High-Speed Electric Freight Train + Heavy Freight Truck Convoy
  const { trainUnits, pantographSparkMat } = buildArticulatedFreightTrain(rootGroup, titaniumMat, reg);
  const heavyTrucks = buildHeavyConvoyTrucks(rootGroup, titaniumMat, reg);

  // Live Under-Deck / Deck-Hugging Load-Wave Structural Pulse Indicators
  const loadWaveGroup = new THREE.Group();
  const loadWaveRingMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const loadWaveArcMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const loadWaveRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(3.2, 0.13, 8, 28)),
      loadWaveRingMat,
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = (i - 1) * 4.8;
    loadWaveGroup.add(ring);
    loadWaveRings.push(ring);
  }
  const stressBelt = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(18.5, 0.36, 6.7)),
    loadWaveArcMat,
  );
  stressBelt.position.y = -0.15;
  loadWaveGroup.add(stressBelt);
  rootGroup.add(loadWaveGroup);

  // 3. Autonomous Quad-Rotor Inspection Drone + Cyan Volumetric LiDAR Fan
  const drone = buildInspectionDrone(rootGroup, titaniumMat, reg);
  const initialDronePos = new THREE.Vector3(-22, 33, 12);
  drone.droneGroup.position.copy(initialDronePos);

  // 4. Nordic Fjord Hydrographic Survey Vessel
  const vessel = buildNordicSurveyVessel(rootGroup, titaniumMat, reg);
  vessel.vesselGroup.position.set(-28, 0.05, 11);

  // 5. Storm Gust Crosswind Streamline Streaks & Midspan TMD Active Stabilization Halo
  const gustStreakMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const gustGeo = reg.track(new THREE.CylinderGeometry(0.06, 0.14, 15.0, 6));
  gustGeo.rotateX(Math.PI / 2);
  const gustStreaks: GustStreakUnit[] = [];
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(gustGeo, gustStreakMat);
    const baseX = -38 + i * 10.8;
    const baseY = deckY + 2.4 + (i % 3) * 4.5;
    mesh.position.set(baseX, baseY, 0);
    mesh.visible = false;
    rootGroup.add(mesh);
    gustStreaks.push({
      mesh,
      baseX,
      baseY,
      phaseOffset: i * 1.35,
      speed: 24 + (i % 3) * 5,
    });
  }

  const tmdHaloMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const tmdHaloRing = new THREE.Mesh(reg.track(new THREE.TorusGeometry(4.4, 0.18, 8, 32)), tmdHaloMat);
  tmdHaloRing.rotation.y = Math.PI / 2;
  tmdHaloRing.position.set(0, deckY, 0);
  rootGroup.add(tmdHaloRing);

  const engineerWorldPos: [number, number, number] = [
    SURVEY_PLATFORM_POS[0] + 0.65,
    SURVEY_PLATFORM_POS[1] + 2.2,
    SURVEY_PLATFORM_POS[2] + 0.15,
  ];

  return {
    rootGroup,
    engineerWorldPos,
    droneGroup: drone.droneGroup,
    surveyVesselGroup: vessel.vesselGroup,
    trainUnits,
    heavyTrucks,
    loadWaveGroup,
    loadWaveRings,
    loadWaveRingMat,
    loadWaveArcMat,
    pantographSparkMat,
    engineerBodyGroup: station.engineerBodyGroup,
    engineerHeadGroup: station.engineerHeadGroup,
    engineerLeftArm: station.engineerLeftArm,
    engineerRightArm: station.engineerRightArm,
    tabletScreenMat: station.tabletScreenMat,
    theodoliteHeadGroup: station.theodoliteHeadGroup,
    laserCoreMesh,
    laserGlowMesh,
    laserCoreMat,
    laserGlowMat,
    laserReticleGroup,
    droneRotors: drone.rotors,
    droneStrobeMat: drone.strobeMat,
    droneGimbalGroup: drone.gimbalGroup,
    lidarFanMesh: drone.lidarFanMesh,
    lidarFanMat: drone.lidarFanMat,
    lidarSweepBar: drone.lidarSweepBar,
    surveyRadarBar: vessel.radarBar,
    surveyBeaconMat: vessel.beaconMat,
    gustStreaks,
    gustStreakMat,
    tmdHaloRing,
    tmdHaloMat,
    trainLeadX: -4.0,
    lastPhase: 'ambient',
    dronePos: initialDronePos,
    droneTargetPos: new THREE.Vector3(-22, 33, 12),
    droneLookTarget: new THREE.Vector3(-46, 38, 0),
    laserOriginWorld: station.laserOriginWorld,
    laserTargetWorld: new THREE.Vector3(-halfSpan, 27.0, 4.1),
    scratchA: new THREE.Vector3(),
    scratchB: new THREE.Vector3(),
    scratchC: new THREE.Vector3(),
    scratchQuat: new THREE.Quaternion(),
    scratchEuler: new THREE.Euler(0, 0, 0, 'XYZ'),
    halfSpan,
    worldSpan,
    deckY,
    deckDepth,
    pylonTopY,
    telemetryOut: {
      trainCenterX: -14.0,
      trainSpanU: 0.35,
      loadWaveIntensity: 0.28,
      droneWorldPos: [initialDronePos.x, initialDronePos.y, initialDronePos.z],
      engineerWorldPos: [engineerWorldPos[0], engineerWorldPos[1], engineerWorldPos[2]],
    },
  };
}

/**
 * Zero-allocation per-frame choreography updater for all Living World bridge actors.
 */
export function updateLivingBridgeActors(
  handle: LivingBridgeActorsHandle,
  input: LivingBridgeUpdateInput,
): LivingBridgeTelemetryOutput {
  const dt = Math.min(0.05, Math.max(0, input.dt));
  const { animSec, phase, phaseElapsedSec, motionPaused, cutawayEnabled, cutawayCenterX, sampleDeck } = input;
  const choreo = evaluateBridgeChoreography(phase, animSec, phaseElapsedSec);

  // Instant scenic staging cue when switching phases so action & laser lock are immediately sharp!
  const phaseChanged = phase !== handle.lastPhase;
  if (phaseChanged) {
    handle.lastPhase = phase;
    if (phase === 'heavy-convoy') {
      handle.trainLeadX = 11.5;
      for (let i = 0; i < handle.heavyTrucks.length; i++) {
        handle.heavyTrucks[i].x = 4.5 - i * 8.5;
      }
    } else if (phase === 'drone-scan') {
      handle.dronePos.set(-34, 42, 11);
    }
  }

  const moveStep = motionPaused ? 0 : dt;

  // -------------------------------------------------------------------------
  // 1. Articulated High-Speed Nordic Electric Freight Train + Load-Wave Pulse
  // -------------------------------------------------------------------------
  handle.trainLeadX += choreo.trainSpeed * moveStep;
  if (handle.trainLeadX > 88.0) {
    handle.trainLeadX = -78.0;
  }

  const deckTopBase = handle.deckY + handle.deckDepth * 0.5 + 0.08;
  for (let i = 0; i < handle.trainUnits.length; i++) {
    const unit = handle.trainUnits[i];
    const ux = handle.trainLeadX + unit.offsetAlongTrack * 1.18;
    const inMain = ux >= -handle.halfSpan && ux <= handle.halfSpan;
    const u = Math.max(0, Math.min(1, (ux + handle.halfSpan) / handle.worldSpan));
    const disp = inMain ? sampleDeck(u, animSec) : { yDrop: 0, twistRad: 0 };
    const hiddenByCut = cutawayEnabled && Math.abs(ux - cutawayCenterX) < 10.2;

    unit.group.visible = !hiddenByCut && ux > -86 && ux < 86;
    if (unit.group.visible) {
      const yDeck = deckTopBase - disp.yDrop + Math.sin(disp.twistRad) * TRAIN_TRACK_Z;
      unit.group.position.set(ux, yDeck, TRAIN_TRACK_Z);
      unit.group.rotation.set(disp.twistRad, 0, 0);
      unit.group.scale.setScalar(1.22);
    }
  }

  handle.pantographSparkMat.opacity = 0.45 + 0.55 * Math.abs(Math.sin(animSec * 19.0));

  const trainCenterX = handle.trainLeadX - 11.0;
  const trainSpanU = Math.max(0, Math.min(1, (trainCenterX + handle.halfSpan) / handle.worldSpan));
  const trainOnMainSpan = trainCenterX > -handle.halfSpan + 3 && trainCenterX < handle.halfSpan - 3;

  // Heavy Freight Truck Convoy riding lane -1.35
  const convoyProminent = phase === 'heavy-convoy';
  for (let i = 0; i < handle.heavyTrucks.length; i++) {
    const tr = handle.heavyTrucks[i];
    tr.x += tr.baseSpeed * choreo.truckSpeedScale * moveStep;
    if (tr.x > 82) tr.x = -82;
    const inMain = tr.x >= -handle.halfSpan && tr.x <= handle.halfSpan;
    const u = Math.max(0, Math.min(1, (tr.x + handle.halfSpan) / handle.worldSpan));
    const disp = inMain ? sampleDeck(u, animSec) : { yDrop: 0, twistRad: 0 };
    const hiddenByCut = cutawayEnabled && Math.abs(tr.x - cutawayCenterX) < 10.2;
    tr.group.visible = !hiddenByCut && tr.x > -84 && tr.x < 84;
    if (tr.group.visible) {
      const yDeck = deckTopBase - disp.yDrop + Math.sin(disp.twistRad) * tr.laneZ;
      tr.group.position.set(tr.x, yDeck, tr.laneZ);
      tr.group.rotation.set(disp.twistRad, 0, 0);
      const scale = convoyProminent ? 1.18 : 0.92;
      tr.group.scale.setScalar(scale);
    }
    const flash = 0.5 + 0.5 * Math.sin(animSec * (convoyProminent ? 12.0 : 5.5) + i * 2.1);
    tr.beaconMat.emissiveIntensity = 1.2 + flash * (convoyProminent ? 3.2 : 1.6);
  }

  // Dynamic Deck Load-Wave Indicator tracking directly beneath the moving train!
  const waveVisible = trainOnMainSpan && !cutawayEnabled;
  handle.loadWaveGroup.visible = waveVisible;
  if (waveVisible) {
    const centerDisp = sampleDeck(trainSpanU, animSec);
    handle.loadWaveGroup.position.set(trainCenterX, handle.deckY - centerDisp.yDrop, 0);
    handle.loadWaveGroup.rotation.set(centerDisp.twistRad, 0, 0);

    const pulse = 0.5 + 0.5 * Math.sin(animSec * 6.5);
    const waveStr = choreo.loadWaveIntensity;
    if (phase === 'heavy-convoy') {
      handle.loadWaveRingMat.color.set('#f59e0b');
      handle.loadWaveArcMat.color.set('#fb7185');
    } else if (phase === 'storm-gust') {
      handle.loadWaveRingMat.color.set('#22d3ee');
      handle.loadWaveArcMat.color.set('#38bdf8');
    } else {
      handle.loadWaveRingMat.color.set('#38bdf8');
      handle.loadWaveArcMat.color.set('#10b981');
    }
    handle.loadWaveRingMat.opacity = (0.18 + waveStr * 0.56) * (0.72 + 0.28 * pulse);
    handle.loadWaveArcMat.opacity = (0.1 + waveStr * 0.34) * (0.78 + 0.22 * pulse);

    for (let i = 0; i < handle.loadWaveRings.length; i++) {
      const ring = handle.loadWaveRings[i];
      const wavePhase = ((animSec * (1.2 + waveStr) + i * 0.33) % 1.0);
      const s = 0.88 + wavePhase * (0.28 + waveStr * 0.26);
      ring.scale.set(s, s, 1);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Sculpted 3D Structural Engineer & Precision Emerald Laser Theodolite
  // -------------------------------------------------------------------------
  // Natural breathing cycle & phase-responsive pose
  const breath = Math.sin(animSec * 2.15) * 0.025;
  handle.engineerBodyGroup.position.y = breath;

  let targetHeadYaw = Math.sin(animSec * 0.65) * 0.22;
  let targetHeadPitch = -0.04 + Math.sin(animSec * 0.9) * 0.05;
  let targetRightArmX = -0.08 + Math.sin(animSec * 1.9) * 0.08;
  let targetLeftArmX = -0.04 + Math.sin(animSec * 1.4) * 0.04;

  if (choreo.engineerMode === 'tracking-convoy') {
    targetHeadYaw = -0.18 + Math.sin(animSec * 1.2) * 0.25;
    targetHeadPitch = -0.02;
    targetRightArmX = -0.32 + Math.sin(animSec * 3.4) * 0.14;
    targetLeftArmX = -0.18;
    handle.tabletScreenMat.color.set('#f59e0b');
    handle.tabletScreenMat.emissive.set('#f59e0b');
  } else if (choreo.engineerMode === 'wind-bracing') {
    targetHeadYaw = -0.12 + Math.sin(animSec * 2.4) * 0.12;
    targetHeadPitch = 0.06;
    targetRightArmX = -0.15;
    targetLeftArmX = -0.22;
    handle.tabletScreenMat.color.set('#22d3ee');
    handle.tabletScreenMat.emissive.set('#06b6d4');
  } else if (choreo.engineerMode === 'logging-lidar') {
    targetHeadYaw = 0.06 + Math.sin(animSec * 1.1) * 0.16;
    targetHeadPitch = 0.14 + Math.sin(animSec * 1.5) * 0.08;
    targetRightArmX = -0.24 + Math.sin(animSec * 2.8) * 0.1;
    targetLeftArmX = -0.28;
    handle.tabletScreenMat.color.set('#34d399');
    handle.tabletScreenMat.emissive.set('#10b981');
  } else {
    handle.tabletScreenMat.color.set('#38bdf8');
    handle.tabletScreenMat.emissive.set('#22d3ee');
  }

  handle.engineerHeadGroup.rotation.y = dampValue(handle.engineerHeadGroup.rotation.y, targetHeadYaw, 5.5, dt);
  handle.engineerHeadGroup.rotation.x = dampValue(handle.engineerHeadGroup.rotation.x, targetHeadPitch, 5.5, dt);
  handle.engineerRightArm.rotation.x = dampValue(handle.engineerRightArm.rotation.x, targetRightArmX, 6.0, dt);
  handle.engineerLeftArm.rotation.x = dampValue(handle.engineerLeftArm.rotation.x, targetLeftArmX, 6.0, dt);

  // Compute exact Emerald Laser Measurement Target anchored flush on Bridge Pylon / Mid-Span
  if (choreo.laserTarget === 'midspan-deck') {
    const lockX = Math.max(-18, Math.min(18, trainCenterX * 0.45));
    const lockU = Math.max(0, Math.min(1, (lockX + handle.halfSpan) / handle.worldSpan));
    const midDisp = sampleDeck(lockU, animSec);
    handle.scratchA.set(lockX, handle.deckY + 0.45 - midDisp.yDrop, 3.05);
  } else if (choreo.laserTarget === 'north-pylon-gallery') {
    handle.scratchA.set(-handle.halfSpan, 35.6, 2.8);
  } else if (choreo.laserTarget === 'north-pylon-crown') {
    handle.scratchA.set(-handle.halfSpan, 49.5 + Math.sin(animSec * 1.2) * 3.8, 1.9);
  } else {
    handle.scratchA.set(-handle.halfSpan, 26.8, 3.6);
  }
  if (phaseChanged || dt === 0) {
    handle.laserTargetWorld.copy(handle.scratchA);
  } else {
    dampVector3(handle.laserTargetWorld, handle.scratchA, 12.0, dt);
  }

  // Align Theodolite Head & Emerald Laser Beam between laserOriginWorld -> laserTargetWorld
  handle.theodoliteHeadGroup.lookAt(handle.laserTargetWorld);
  handle.scratchB.subVectors(handle.laserTargetWorld, handle.laserOriginWorld);
  const beamLen = handle.scratchB.length();
  if (beamLen > 0.1) {
    handle.scratchC.copy(handle.laserOriginWorld).addScaledVector(handle.scratchB, 0.5);
    handle.scratchB.multiplyScalar(1 / beamLen);
    handle.scratchQuat.setFromUnitVectors(UP_AXIS, handle.scratchB);

    handle.laserCoreMesh.position.copy(handle.scratchC);
    handle.laserCoreMesh.quaternion.copy(handle.scratchQuat);
    handle.laserCoreMesh.scale.set(1, beamLen, 1);

    handle.laserGlowMesh.position.copy(handle.scratchC);
    handle.laserGlowMesh.quaternion.copy(handle.scratchQuat);
    handle.laserGlowMesh.scale.set(1, beamLen, 1);
  }
  handle.laserCoreMat.opacity = 0.72 + choreo.laserBeamOpacity * 0.25;
  handle.laserGlowMat.opacity = 0.22 + choreo.laserBeamOpacity * 0.22;

  handle.laserReticleGroup.position.copy(handle.laserTargetWorld);
  handle.laserReticleGroup.rotation.z = animSec * 2.2;
  const retScale = 0.85 + 0.25 * Math.sin(animSec * 6.0);
  handle.laserReticleGroup.scale.setScalar(retScale);

  // -------------------------------------------------------------------------
  // 3. Autonomous Quad-Rotor Bridge Inspection Drone + Cyan LiDAR Scan Fan
  // -------------------------------------------------------------------------
  if (choreo.droneMode === 'pylon-lidar-scan') {
    const ascendY = 30.0 + choreo.lidarScanSweep01 * 23.0;
    const orbitAng = animSec * 0.75;
    handle.droneTargetPos.set(
      -handle.halfSpan + 9.5 + Math.cos(orbitAng) * 3.8,
      ascendY,
      10.5 + Math.sin(orbitAng) * 4.2,
    );
    handle.droneLookTarget.set(-handle.halfSpan, ascendY - 0.8, 0.5);
  } else if (choreo.droneMode === 'convoy-escort') {
    const escortX = Math.max(-30, Math.min(26, trainCenterX + 5.0));
    handle.droneTargetPos.set(escortX, handle.deckY + 10.5 + Math.sin(animSec * 1.8) * 1.4, 12.5);
    handle.droneLookTarget.set(escortX - 3.0, handle.deckY + 1.0, 1.5);
  } else if (choreo.droneMode === 'wind-hold') {
    handle.droneTargetPos.set(
      -26.0 + Math.sin(animSec * 3.2) * 1.1,
      34.0 + Math.cos(animSec * 2.7) * 0.9,
      13.5 + Math.sin(animSec * 2.1) * 0.8,
    );
    handle.droneLookTarget.set(-handle.halfSpan, 35.6, 0);
  } else {
    // Graceful scenic figure-8 inspection patrol across upper-left span (clearly framed in default shot!)
    handle.droneTargetPos.set(
      -19.0 + Math.sin(animSec * 0.42) * 14.0,
      33.5 + Math.sin(animSec * 0.84) * 3.8,
      13.0 + Math.cos(animSec * 0.42) * 5.0,
    );
    handle.droneLookTarget.set(-22.0, 24.0, 0);
  }

  dampVector3(handle.dronePos, handle.droneTargetPos, 3.2, dt);
  handle.droneGroup.position.copy(handle.dronePos);

  const pitchTilt =
    choreo.droneMode === 'wind-hold'
      ? -0.26 + Math.sin(animSec * 7.5) * 0.05
      : Math.sin(animSec * 1.3) * 0.06;
  const rollTilt = Math.cos(animSec * 1.1) * 0.08;
  handle.droneGroup.rotation.set(pitchTilt, Math.sin(animSec * 0.45) * 0.35, rollTilt);

  const rotorOmega = choreo.droneMode === 'wind-hold' ? 36.0 : 26.0;
  for (let i = 0; i < handle.droneRotors.length; i++) {
    handle.droneRotors[i].rotation.y += (i % 2 === 0 ? 1 : -1) * rotorOmega * moveStep;
  }

  const strobeFlash = Math.sin(animSec * (choreo.droneMode === 'pylon-lidar-scan' ? 11.0 : 6.5)) > 0.35;
  handle.droneStrobeMat.color.set(strobeFlash ? '#ffffff' : '#38bdf8');

  // Aim Gimbal + Translucent Cyan LiDAR Scan Fan toward inspection target
  handle.droneGimbalGroup.lookAt(handle.droneLookTarget);
  handle.lidarFanMesh.visible = choreo.lidarFanOpacity > 0.04;
  handle.lidarSweepBar.visible = handle.lidarFanMesh.visible;
  handle.lidarFanMat.opacity = choreo.lidarFanOpacity;
  handle.lidarSweepBar.position.y = (choreo.lidarScanSweep01 - 0.5) * 4.4;

  // -------------------------------------------------------------------------
  // 4. Nordic Fjord Hydrographic Survey Vessel (open left-center channel)
  // -------------------------------------------------------------------------
  const vesselLoop = (animSec * 1.35 * choreo.boatSpeedScale + 4.0) % 28.0;
  const vesselX = -35.0 + vesselLoop * 0.58;
  const vesselZ = 4.0 + vesselLoop * 0.42;
  const swellAmp = phase === 'storm-gust' ? 0.24 : 0.09;
  handle.surveyVesselGroup.position.set(vesselX, Math.sin(animSec * 2.1) * swellAmp, vesselZ);
  handle.surveyVesselGroup.rotation.set(
    Math.sin(animSec * 1.7) * (swellAmp * 0.35),
    Math.atan2(0.58, 0.42),
    Math.cos(animSec * 1.9) * (swellAmp * 0.45),
  );
  handle.surveyRadarBar.rotation.y = animSec * 3.8;
  handle.surveyBeaconMat.emissiveIntensity = 1.6 + 1.4 * (0.5 + 0.5 * Math.sin(animSec * 5.2));

  // -------------------------------------------------------------------------
  // 5. Storm Gust Crosswind Streamlines & TMD Active Stabilization Halo
  // -------------------------------------------------------------------------
  const gustActive = choreo.windGustIntensity > 0.35;
  handle.gustStreakMat.opacity = gustActive ? choreo.windGustIntensity * 0.46 : 0;
  for (let i = 0; i < handle.gustStreaks.length; i++) {
    const g = handle.gustStreaks[i];
    g.mesh.visible = gustActive;
    if (gustActive) {
      const zTravel = ((animSec * g.speed + g.phaseOffset * 7.5) % 44.0) - 22.0;
      g.mesh.position.set(
        g.baseX + Math.sin(animSec * 2.6 + g.phaseOffset) * 1.4,
        g.baseY + Math.cos(animSec * 3.1 + g.phaseOffset) * 0.65,
        zTravel,
      );
    }
  }

  const tmdVisible = choreo.tmdPulseStrength > 0.32 && !cutawayEnabled;
  handle.tmdHaloRing.visible = tmdVisible;
  if (tmdVisible) {
    const midDisp = sampleDeck(0.5, animSec);
    handle.tmdHaloRing.position.set(0, handle.deckY - midDisp.yDrop, 0);
    handle.tmdHaloRing.rotation.x = midDisp.twistRad;
    const hScale = 0.92 + choreo.tmdPulseStrength * 0.24;
    handle.tmdHaloRing.scale.set(hScale, hScale, 1);
    handle.tmdHaloMat.opacity = choreo.tmdPulseStrength * 0.55;
  }

  // Update reusable telemetry output (0 per-frame allocations!)
  handle.telemetryOut.trainCenterX = trainCenterX;
  handle.telemetryOut.trainSpanU = trainSpanU;
  handle.telemetryOut.loadWaveIntensity = trainOnMainSpan ? choreo.loadWaveIntensity : 0;
  handle.telemetryOut.droneWorldPos[0] = handle.dronePos.x;
  handle.telemetryOut.droneWorldPos[1] = handle.dronePos.y;
  handle.telemetryOut.droneWorldPos[2] = handle.dronePos.z;
  return handle.telemetryOut;
}
