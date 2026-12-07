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
  readonly cableBotWorldPos: readonly [number, number, number];
  readonly gantryWorldPos: readonly [number, number, number];
  readonly ferryWorldPos: readonly [number, number, number];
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
  readonly cableBotGroup: THREE.Group;
  readonly cableBotRollers: readonly THREE.Object3D[];
  readonly cableBotSensorArm: THREE.Group;
  readonly cableBotStrobeAmberMat: THREE.MeshStandardMaterial;
  readonly cableBotStrobeCyanMat: THREE.MeshBasicMaterial;
  readonly ultrasonicRings: readonly THREE.Mesh[];
  readonly ultrasonicRingMat: THREE.MeshBasicMaterial;
  readonly ultrasonicConeMat: THREE.MeshBasicMaterial;
  readonly hangerScanCollar: THREE.Mesh;
  readonly hangerScanCollarMat: THREE.MeshBasicMaterial;
  readonly hangerRopeInst: THREE.InstancedMesh;
  readonly hangerStationsU: readonly number[];
  readonly underDeckGantryGroup: THREE.Group;
  readonly gantryScanFanMat: THREE.MeshBasicMaterial;
  readonly gantryScanBar: THREE.Mesh;
  readonly gantryBeaconMat: THREE.MeshStandardMaterial;
  readonly droneGroup: THREE.Group;
  readonly electricFerryGroup: THREE.Group;
  readonly trainUnits: readonly TrainUnit[];
  readonly heavyTrucks: readonly HeavyTruckUnit[];
  readonly loadWaveGroup: THREE.Group;
  readonly loadWaveRings: readonly THREE.Mesh[];
  readonly loadWaveRingMat: THREE.MeshBasicMaterial;
  readonly loadWaveArcMat: THREE.MeshBasicMaterial;
  readonly pantographSparkMat: THREE.MeshBasicMaterial;
  readonly droneRotors: readonly THREE.Object3D[];
  readonly droneStrobeMat: THREE.MeshBasicMaterial;
  readonly droneGimbalGroup: THREE.Group;
  readonly lidarFanMesh: THREE.Mesh;
  readonly lidarFanMat: THREE.MeshBasicMaterial;
  readonly lidarSweepBar: THREE.Mesh;
  readonly ferryRadarBar: THREE.Object3D;
  readonly ferryBeaconMat: THREE.MeshStandardMaterial;
  readonly gustStreaks: readonly GustStreakUnit[];
  readonly gustStreakMat: THREE.MeshBasicMaterial;
  readonly tmdHaloRing: THREE.Mesh;
  readonly tmdHaloMat: THREE.MeshBasicMaterial;
  // Mutable runtime state (zero allocations per frame)
  trainLeadX: number;
  cableBotU: number;
  gantryX: number;
  lastPhase: BridgeScenarioPhaseId;
  readonly cableBotPos: THREE.Vector3;
  readonly dronePos: THREE.Vector3;
  readonly droneTargetPos: THREE.Vector3;
  readonly droneLookTarget: THREE.Vector3;
  readonly scratchA: THREE.Vector3;
  readonly scratchB: THREE.Vector3;
  readonly scratchC: THREE.Vector3;
  readonly scratchD: THREE.Vector3;
  readonly scratchE: THREE.Vector3;
  readonly scratchMat4: THREE.Matrix4;
  readonly scratchQuat: THREE.Quaternion;
  readonly scratchEuler: THREE.Euler;
  readonly halfSpan: number;
  readonly worldSpan: number;
  readonly deckY: number;
  readonly deckDepth: number;
  readonly deckWidth: number;
  readonly pylonTopY: number;
  readonly cableYTop: number;
  readonly cableYLow: number;
  readonly cableZTop: number;
  readonly cableZLow: number;
  readonly telemetryOut: {
    trainCenterX: number;
    trainSpanU: number;
    loadWaveIntensity: number;
    droneWorldPos: [number, number, number];
    cableBotWorldPos: [number, number, number];
    gantryWorldPos: [number, number, number];
    ferryWorldPos: [number, number, number];
  };
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const Z_WORLD_AXIS = new THREE.Vector3(0, 0, 1);
const TRAIN_TRACK_Z = 1.78;
const HANGER_STATION_COUNT = 13;

/**
 * Evaluates exact 3D point on the cradled parabolic main suspension cable (zero allocations).
 */
export function evalMainParabolicCablePoint(
  u: number,
  zSign: -1 | 1,
  halfSpan: number,
  yTop: number,
  yLow: number,
  zTop: number,
  zLow: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const s = 2.0 * u - 1.0;
  const s2 = s * s;
  out.set(
    s * halfSpan,
    yLow + (yTop - yLow) * s2,
    zSign * (zLow + (zTop - zLow) * s2),
  );
  return out;
}

/**
 * Evaluates analytical unit tangent vector along the parabolic main suspension cable (+X direction).
 */
export function evalMainParabolicCableTangent(
  u: number,
  zSign: -1 | 1,
  halfSpan: number,
  yTop: number,
  yLow: number,
  zTop: number,
  zLow: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const s = 2.0 * u - 1.0;
  out.set(
    halfSpan,
    2.0 * (yTop - yLow) * s,
    zSign * 2.0 * (zTop - zLow) * s,
  );
  return out.normalize();
}

function createLidarFanGeometry(length: number, halfWidth: number): THREE.BufferGeometry {
  // Crisp volumetric triangular fan extending along +Z from gimbal aperture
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

// ---------------------------------------------------------------------------
// 1. Twin Parabolic Main Suspension Cables, Crown Saddles & Hanger Ropes
// ---------------------------------------------------------------------------

function buildMainParabolicSuspensionCables(
  rootGroup: THREE.Group,
  halfSpan: number,
  deckY: number,
  deckWidth: number,
  yTop: number,
  yLow: number,
  zTop: number,
  zLow: number,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  hangerRopeInst: THREE.InstancedMesh;
  hangerStationsU: number[];
} {
  const mainCableMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#e6eef7',
      roughness: 0.26,
      metalness: 0.86,
    }),
  );
  const clampBandMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const hangerMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.3,
      metalness: 0.82,
    }),
  );

  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const dummy = new THREE.Object3D();

  // Main span parabolic suspension cables (front +Z and rear -Z)
  for (const zSign of [-1, 1] as const) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      pts.push(
        evalMainParabolicCablePoint(u, zSign, halfSpan, yTop, yLow, zTop, zLow, new THREE.Vector3()),
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cableGeo = reg.track(new THREE.TubeGeometry(curve, 48, 0.34, 10, false));
    const cableMesh = new THREE.Mesh(cableGeo, mainCableMat);
    cableMesh.castShadow = true;
    rootGroup.add(cableMesh);

    // Parabolic Backstay Main Cables sweeping from each pylon crown to headland anchor blocks
    for (const side of [-1, 1] as const) {
      const bPts: THREE.Vector3[] = [];
      const xStart = side * halfSpan;
      const xEnd = side * 75.5;
      const yEnd = deckY - 1.2;
      for (let j = 0; j <= 12; j++) {
        const t = j / 12;
        const bx = xStart + (xEnd - xStart) * t;
        const sag = Math.sin(t * Math.PI) * 1.4;
        const by = yTop + (yEnd - yTop) * Math.pow(t, 0.92) - sag;
        const bz = zSign * (zTop + (zLow - zTop) * t);
        bPts.push(new THREE.Vector3(bx, by, bz));
      }
      const bCurve = new THREE.CatmullRomCurve3(bPts);
      const bGeo = reg.track(new THREE.TubeGeometry(bCurve, 18, 0.32, 8, false));
      const bMesh = new THREE.Mesh(bGeo, mainCableMat);
      rootGroup.add(bMesh);
    }
  }

  // Sculpted Machined-Titanium Tower Crown Main Cable Saddles (4 saddles)
  const saddleGeo = reg.track(new THREE.BoxGeometry(2.6, 1.05, 0.96));
  const saddleInst = new THREE.InstancedMesh(saddleGeo, titaniumMat, 4);
  let sIdx = 0;
  for (const side of [-1, 1] as const) {
    for (const zSign of [-1, 1] as const) {
      dummy.position.set(side * halfSpan, yTop - 0.05, zSign * zTop);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      saddleInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  saddleInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(saddleInst);

  // Machined Cable Clamp Bands + Vertical Suspender Hanger Ropes along the main span
  const hangerStationsU: number[] = [];
  for (let i = 0; i < HANGER_STATION_COUNT; i++) {
    hangerStationsU.push(0.08 + (i / (HANGER_STATION_COUNT - 1)) * 0.84);
  }

  const bandGeo = reg.track(new THREE.CylinderGeometry(0.45, 0.45, 0.72, 10));
  const bandInst = new THREE.InstancedMesh(bandGeo, clampBandMat, HANGER_STATION_COUNT * 2);
  let bCursor = 0;
  for (const zSign of [-1, 1] as const) {
    for (let i = 0; i < hangerStationsU.length; i++) {
      const u = hangerStationsU[i];
      evalMainParabolicCablePoint(u, zSign, halfSpan, yTop, yLow, zTop, zLow, tmpPt);
      evalMainParabolicCableTangent(u, zSign, halfSpan, yTop, yLow, zTop, zLow, tmpTan);
      tmpQuat.setFromUnitVectors(UP_AXIS, tmpTan);
      dummy.position.copy(tmpPt);
      dummy.quaternion.copy(tmpQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bandInst.setMatrixAt(bCursor++, dummy.matrix);
    }
  }
  bandInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(bandInst);

  const unitHangerGeo = reg.track(new THREE.CylinderGeometry(0.058, 0.058, 1.0, 6));
  const hangerRopeInst = new THREE.InstancedMesh(unitHangerGeo, hangerMat, HANGER_STATION_COUNT * 2);
  // Pre-seed initial vertical hanger matrices (updated live each frame to follow deck sag & cutaway)
  const anchorZ = deckWidth * 0.475;
  let hCursor = 0;
  for (const zSign of [-1, 1] as const) {
    for (let i = 0; i < hangerStationsU.length; i++) {
      const u = hangerStationsU[i];
      evalMainParabolicCablePoint(u, zSign, halfSpan, yTop, yLow, zTop, zLow, tmpPt);
      const pDeck = new THREE.Vector3(tmpPt.x, deckY + 0.25, zSign * anchorZ);
      const dir = new THREE.Vector3().subVectors(tmpPt, pDeck);
      const len = dir.length();
      dummy.position.copy(pDeck).addScaledVector(dir, 0.5);
      dummy.quaternion.setFromUnitVectors(UP_AXIS, dir.normalize());
      dummy.scale.set(1, Math.max(0.05, len), 1);
      dummy.updateMatrix();
      hangerRopeInst.setMatrixAt(hCursor++, dummy.matrix);
    }
  }
  hangerRopeInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(hangerRopeInst);

  return { hangerRopeInst, hangerStationsU };
}

// ---------------------------------------------------------------------------
// 2. Primary Non-Human Actor A: Articulated Main-Cable Climbing Inspection Robot
// ---------------------------------------------------------------------------

function buildCableClimbingRobot(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  cableBotGroup: THREE.Group;
  rollers: THREE.Object3D[];
  sensorArm: THREE.Group;
  strobeAmberMat: THREE.MeshStandardMaterial;
  strobeCyanMat: THREE.MeshBasicMaterial;
  ultrasonicRings: THREE.Mesh[];
  ultrasonicRingMat: THREE.MeshBasicMaterial;
  ultrasonicConeMat: THREE.MeshBasicMaterial;
  hangerScanCollar: THREE.Mesh;
  hangerScanCollarMat: THREE.MeshBasicMaterial;
} {
  const cableBotGroup = new THREE.Group();
  cableBotGroup.name = 'tvt-cable-climbing-robot';
  rootGroup.add(cableBotGroup);

  const amberHullMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: new THREE.Color('#92400e'),
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.36,
    }),
  );
  const gunmetalMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  const rubberRollerMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.85,
      metalness: 0.12,
    }),
  );
  const workLedMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: new THREE.Color('#7dd3fc'),
      emissiveIntensity: 2.6,
      roughness: 0.14,
    }),
  );
  const strobeAmberMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 3.0,
      roughness: 0.18,
    }),
  );
  const strobeCyanMat = reg.track(new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
  const ultrasonicRingMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const ultrasonicConeMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const hangerScanCollarMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Fore & Aft Articulated Split-Clamp Drive Bogies wrapping 360 deg around the cable (+X axis!)
  const clampRingGeo = reg.track(new THREE.TorusGeometry(0.62, 0.16, 10, 18));
  clampRingGeo.rotateY(Math.PI / 2);
  const jawGeo = reg.track(new THREE.BoxGeometry(0.55, 0.24, 1.56));
  const rollerGeo = reg.track(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 10));
  rollerGeo.rotateX(Math.PI / 2);
  const rollerRimGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8));
  rollerRimGeo.rotateX(Math.PI / 2);

  const rollers: THREE.Object3D[] = [];
  const bogieXs = [-1.62, 1.62];
  const wheelAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

  for (const bx of bogieXs) {
    const clampRing = new THREE.Mesh(clampRingGeo, titaniumMat);
    clampRing.position.set(bx, 0, 0);
    clampRing.castShadow = true;
    cableBotGroup.add(clampRing);

    const upperJaw = new THREE.Mesh(jawGeo, amberHullMat);
    upperJaw.position.set(bx, 0.68, 0);
    const lowerJaw = new THREE.Mesh(jawGeo, gunmetalMat);
    lowerJaw.position.set(bx, -0.68, 0);
    cableBotGroup.add(upperJaw, lowerJaw);

    for (const ang of wheelAngles) {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(bx, Math.sin(ang) * 0.56, Math.cos(ang) * 0.56);
      const tire = new THREE.Mesh(rollerGeo, rubberRollerMat);
      const hub = new THREE.Mesh(rollerRimGeo, amberHullMat);
      wheelPivot.add(tire, hub);
      cableBotGroup.add(wheelPivot);
      rollers.push(wheelPivot);
    }
  }

  // Twin Lateral Titanium Frame Tie-Rods bridging fore & aft drive bogies
  const tieRodGeo = reg.track(new THREE.CylinderGeometry(0.085, 0.085, 3.55, 8));
  tieRodGeo.rotateZ(Math.PI / 2);
  for (const zSign of [-1, 1]) {
    for (const yOff of [-0.48, 0.48]) {
      const rod = new THREE.Mesh(tieRodGeo, titaniumMat);
      rod.position.set(0, yOff, zSign * 0.68);
      cableBotGroup.add(rod);
    }
  }

  // Central High-Vis Amber Armored Avionics & Ultrasonic NDT Core Chassis
  const chassisMain = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.55, 0.96, 1.56)), amberHullMat);
  chassisMain.position.set(0, 0.86, 0);
  chassisMain.castShadow = true;

  const sideBatteryL = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.05, 0.54, 0.36)), gunmetalMat);
  sideBatteryL.position.set(0, 0.12, 0.88);
  const sideBatteryR = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.05, 0.54, 0.36)), gunmetalMat);
  sideBatteryR.position.set(0, 0.12, -0.88);

  const silverStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.6, 0.16, 1.6)), titaniumMat);
  silverStripe.position.set(0, 0.92, 0);

  // Protective Roll-Cage Arch & Dorsal Telemetry Array + Twin Pulsing Beacons
  const archLeft = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.14, 0.68, 1.48)), gunmetalMat);
  archLeft.position.set(-0.92, 1.58, 0);
  const archRight = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.14, 0.68, 1.48)), gunmetalMat);
  archRight.position.set(0.92, 1.58, 0);
  const archRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.02, 0.14, 1.48)), gunmetalMat);
  archRoof.position.set(0, 1.9, 0);

  const radarDish = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.36, 0.24, 0.16, 12)), titaniumMat);
  radarDish.position.set(-0.45, 2.08, 0);
  radarDish.rotation.z = 0.22;

  const amberBeacon = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.15, 0.18, 0.32, 10)), strobeAmberMat);
  amberBeacon.position.set(0.55, 2.12, 0.42);
  const cyanBeacon = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.17, 10, 8)), strobeCyanMat);
  cyanBeacon.position.set(0.55, 2.12, -0.42);

  // Twin Fore & Aft Work-Flood LED Bars (emissive self-lit, zero dynamic point emitters!)
  const ledBarGeo = reg.track(new THREE.BoxGeometry(0.1, 0.22, 0.98));
  const ledFore = new THREE.Mesh(ledBarGeo, workLedMat);
  ledFore.position.set(1.32, 0.96, 0);
  const ledAft = new THREE.Mesh(ledBarGeo, workLedMat);
  ledAft.position.set(-1.32, 0.96, 0);

  cableBotGroup.add(
    chassisMain,
    sideBatteryL,
    sideBatteryR,
    silverStripe,
    archLeft,
    archRight,
    archRoof,
    radarDish,
    amberBeacon,
    cyanBeacon,
    ledFore,
    ledAft,
  );

  // Articulated Ventral 2-Axis Ultrasonic & Optical NDT Inspection Arm
  const sensorArm = new THREE.Group();
  sensorArm.position.set(0, -0.72, 0.38);
  cableBotGroup.add(sensorArm);

  const armUpper = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.24, 0.72, 0.24)), titaniumMat);
  armUpper.position.set(0, -0.34, 0.12);
  const armJoint = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.2, 10, 8)), amberHullMat);
  armJoint.position.set(0, -0.72, 0.2);
  const sensorHead = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.68, 0.36, 0.48)), gunmetalMat);
  sensorHead.position.set(0, -0.96, 0.22);
  const sensorLens = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 10)), strobeCyanMat);
  sensorLens.position.set(0, -1.16, 0.22);

  // Volumetric Cyan Ultrasonic Cone radiating downward onto hanger ropes & cable clamps
  const scanConeGeo = reg.track(new THREE.ConeGeometry(2.1, 5.4, 14, 1, true));
  const scanCone = new THREE.Mesh(scanConeGeo, ultrasonicConeMat);
  scanCone.position.set(0, -3.85, 0.22);
  sensorArm.add(armUpper, armJoint, sensorHead, sensorLens, scanCone);

  // 3 Concentric Additive Cyan Ultrasonic Crack-Detection Rings coaxially around main cable
  const ringGeo = reg.track(new THREE.TorusGeometry(1.24, 0.11, 8, 28));
  ringGeo.rotateY(Math.PI / 2);
  const ultrasonicRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(ringGeo, ultrasonicRingMat);
    cableBotGroup.add(ring);
    ultrasonicRings.push(ring);
  }

  // Dynamic Vertical Hanger-Rope Ultrasonic Scan Collar (slides down nearest hanger rope!)
  const hangerCollarGeo = reg.track(new THREE.TorusGeometry(0.62, 0.11, 8, 20));
  hangerCollarGeo.rotateX(Math.PI / 2);
  const hangerScanCollar = new THREE.Mesh(hangerCollarGeo, hangerScanCollarMat);
  rootGroup.add(hangerScanCollar);

  return {
    cableBotGroup,
    rollers,
    sensorArm,
    strobeAmberMat,
    strobeCyanMat,
    ultrasonicRings,
    ultrasonicRingMat,
    ultrasonicConeMat,
    hangerScanCollar,
    hangerScanCollarMat,
  };
}

// ---------------------------------------------------------------------------
// 3. Primary Non-Human Actor B: Under-Deck Traveling Structural-Maintenance Gantry
// ---------------------------------------------------------------------------

function buildUnderDeckMaintenanceGantry(
  rootGroup: THREE.Group,
  deckWidth: number,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  gantryGroup: THREE.Group;
  scanFanMat: THREE.MeshBasicMaterial;
  scanBar: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'tvt-under-deck-gantry';
  rootGroup.add(gantryGroup);

  const gantryAmberMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: new THREE.Color('#78350f'),
      emissiveIntensity: 0.24,
      roughness: 0.34,
      metalness: 0.42,
    }),
  );
  const darkTrussMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.48,
      metalness: 0.68,
    }),
  );
  const beaconMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 2.8,
      roughness: 0.18,
    }),
  );
  const soffitLedMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#cffafe',
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 2.4,
      roughness: 0.14,
    }),
  );
  const scanFanMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const spanZ = deckWidth + 2.1; // Hooks cleanly outside both aerodynamic box-girder edges
  const halfZ = spanZ * 0.5;

  // Main Underslung Transverse Maintenance Platform Deck
  const deckBase = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.4, 0.34, spanZ)), darkTrussMat);
  deckBase.position.set(0, -1.25, 0);
  deckBase.castShadow = true;

  const sideTrussF = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.18, 0.82, spanZ)), gantryAmberMat);
  sideTrussF.position.set(1.62, -0.84, 0);
  const sideTrussB = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.18, 0.82, spanZ)), gantryAmberMat);
  sideTrussB.position.set(-1.62, -0.84, 0);

  // Central Autonomous Laser-Profilometer & Deflection-Telemetry Instrumentation Pod
  const pod = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.15, 0.88, 2.45)), darkTrussMat);
  pod.position.set(0, -0.78, 0);
  const podTrim = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.22, 0.18, 2.52)), gantryAmberMat);
  podTrim.position.set(0, -0.42, 0);
  const ledBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.28, 0.12, deckWidth * 0.82)), soffitLedMat);
  ledBar.position.set(0, -0.32, 0);

  gantryGroup.add(deckBase, sideTrussF, sideTrussB, pod, podTrim, ledBar);

  // Twin Upturned C-Clamp Bogie Columns & Rail Carriages gripping the outer box-girder soffit
  const colGeo = reg.track(new THREE.BoxGeometry(1.55, 2.05, 0.42));
  const hookGeo = reg.track(new THREE.BoxGeometry(1.85, 0.36, 1.05));
  const beaconGeo = reg.track(new THREE.SphereGeometry(0.2, 8, 8));
  for (const zSign of [-1, 1]) {
    const col = new THREE.Mesh(colGeo, gantryAmberMat);
    col.position.set(0, -0.32, zSign * (halfZ - 0.15));
    col.castShadow = true;

    const hook = new THREE.Mesh(hookGeo, titaniumMat);
    hook.position.set(0, 0.56, zSign * (halfZ - 0.52));

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.86, zSign * (halfZ - 0.12));

    gantryGroup.add(col, hook, beacon);
  }

  // Translucent Upward Emerald-Cyan Laser Deflection-Scan Curtains probing box-girder soffit
  const curtainGeo = reg.track(new THREE.PlaneGeometry(3.2, 1.35));
  const curtainA = new THREE.Mesh(curtainGeo, scanFanMat);
  curtainA.position.set(0, 0.12, 1.25);
  curtainA.rotation.x = 0.24;
  const curtainB = new THREE.Mesh(curtainGeo, scanFanMat);
  curtainB.position.set(0, 0.12, -1.25);
  curtainB.rotation.x = -0.24;

  const scanBar = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.24, 0.14, deckWidth * 0.92)),
    reg.track(
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  scanBar.position.set(0, 0.36, 0);

  gantryGroup.add(curtainA, curtainB, scanBar);

  return { gantryGroup, scanFanMat, scanBar, beaconMat };
}

// ---------------------------------------------------------------------------
// 4. Secondary Non-Human Actors: Freight Train, Heavy Convoy, Drone, Electric Ferry
// ---------------------------------------------------------------------------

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

  const noseWedge = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.42, 0.62, 1.12, 6)), locoRedMat);
  noseWedge.rotation.z = -Math.PI / 2;
  noseWedge.scale.set(1.0, 1.0, 1.15);
  noseWedge.position.set(2.55, 0.78, 0);
  const cabWindow = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.75, 0.42, 1.04)), warmWinMat);
  cabWindow.position.set(1.88, 1.22, 0);
  const sideWinStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.6, 0.28, 1.15)), warmWinMat);
  sideWinStrip.position.set(-0.35, 1.2, 0);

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

  // 1..4. Four Articulated Intermodal Freight Cars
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

  // 5. Rear Electric Booster / Telemetry Tail Unit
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

  const cabGeo = reg.track(new THREE.BoxGeometry(1.18, 0.96, 0.82));
  const bedGeo = reg.track(new THREE.BoxGeometry(3.4, 0.28, 0.84));
  const turbineGeo = reg.track(new THREE.CylinderGeometry(0.38, 0.38, 2.9, 10));
  turbineGeo.rotateZ(Math.PI / 2);
  const hlGeo = reg.track(new THREE.BoxGeometry(0.08, 0.14, 0.18));
  const beaconGeo = reg.track(new THREE.SphereGeometry(0.14, 8, 8));

  const startXs = [-8, -22, -36];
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
    cab.position.set(2.0, 0.58, 0);
    cab.castShadow = true;
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(-0.2, 0.28, 0);
    const cargo = new THREE.Mesh(turbineGeo, i % 2 === 0 ? cargoMat : titaniumMat);
    cargo.position.set(-0.2, 0.76, 0);
    cargo.castShadow = true;
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(2.02, 1.18, 0);
    const hlL = new THREE.Mesh(hlGeo, hlMat);
    hlL.position.set(2.6, 0.4, -0.25);
    const hlR = new THREE.Mesh(hlGeo, hlMat);
    hlR.position.set(2.6, 0.4, 0.25);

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
  droneGroup.scale.setScalar(1.65);
  rootGroup.add(droneGroup);

  const carbonMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.34, metalness: 0.65 }),
  );
  const canopyMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: new THREE.Color('#9a3412'),
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  const rotorDiscMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const strobeMat = reg.track(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const portRedMat = reg.track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const stbdGreenMat = reg.track(new THREE.MeshBasicMaterial({ color: '#10b981' }));
  const lidarFanMat = reg.track(
    new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.34,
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

  // Underslung Gimbaled Optical + Wind/LiDAR Scanner Turret + Volumetric Cyan Fan
  const gimbalGroup = new THREE.Group();
  gimbalGroup.position.set(0, -0.32, 0);
  droneGroup.add(gimbalGroup);

  const turret = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.24, 10, 8)), carbonMat);
  const lens = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10)), strobeMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.2;
  gimbalGroup.add(turret, lens);

  const lidarFanMesh = new THREE.Mesh(reg.track(createLidarFanGeometry(11.0, 4.6)), lidarFanMat);
  lidarFanMesh.position.z = 0.22;
  gimbalGroup.add(lidarFanMesh);

  const lidarSweepBar = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(7.2, 0.15, 0.15)),
    reg.track(
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  lidarSweepBar.position.set(0, 0, 10.0);
  gimbalGroup.add(lidarSweepBar);

  return { droneGroup, rotors, strobeMat, gimbalGroup, lidarFanMesh, lidarFanMat, lidarSweepBar };
}

// ---------------------------------------------------------------------------
// 5. Sleek Double-Ended Nordic Fjord Zero-Emission Electric Catamaran Ferry
// ---------------------------------------------------------------------------

function buildNordicElectricFerry(
  rootGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): {
  ferryGroup: THREE.Group;
  radarBar: THREE.Object3D;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const ferryGroup = new THREE.Group();
  ferryGroup.name = 'tvt-nordic-electric-ferry';
  rootGroup.add(ferryGroup);

  const whiteHullMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.18 }),
  );
  const fjordTealMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.34, metalness: 0.32 }),
  );
  const darkNavyMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#0f294a', roughness: 0.42, metalness: 0.45 }),
  );
  const deckGrayMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.68, metalness: 0.32 }),
  );
  const rampAmberMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.38, metalness: 0.28 }),
  );
  const electricGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: new THREE.Color('#10b981'),
      emissiveIntensity: 2.1,
      roughness: 0.18,
    }),
  );
  const loungeGlowMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new THREE.Color('#fbbf24'),
      emissiveIntensity: 1.9,
      roughness: 0.16,
    }),
  );
  const solarMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#0c2340', roughness: 0.18, metalness: 0.85 }),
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
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Twin Sculpted Catamaran Demihulls (+Z forward, symmetric double-ended Nordic ferry)
  const demiShape = new THREE.Shape();
  demiShape.moveTo(0, 8.4);
  demiShape.quadraticCurveTo(0.95, 5.4, 0.92, 0);
  demiShape.quadraticCurveTo(0.95, -5.4, 0, -8.4);
  demiShape.quadraticCurveTo(-0.95, -5.4, -0.92, 0);
  demiShape.quadraticCurveTo(-0.95, 5.4, 0, 8.4);

  const demiGeo = reg.track(
    new THREE.ExtrudeGeometry(demiShape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    }),
  );
  demiGeo.rotateX(-Math.PI / 2);

  for (const xSign of [-1, 1]) {
    const hull = new THREE.Mesh(demiGeo, fjordTealMat);
    hull.position.set(xSign * 1.95, -0.35, 0);
    hull.castShadow = true;
    ferryGroup.add(hull);

    const boot = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.88, 0.34, 11.4)), darkNavyMat);
    boot.position.set(xSign * 1.95, 0.12, 0);
    ferryGroup.add(boot);
  }

  // Bridging Main Vehicle Car-Deck + Fore/Aft Amber Folding Boarding Ramps
  const bridgeDeck = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.85, 0.56, 14.6)), whiteHullMat);
  bridgeDeck.position.set(0, 1.38, 0);
  bridgeDeck.castShadow = true;

  const carDeckSurface = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.8, 0.12, 13.8)), deckGrayMat);
  carDeckSurface.position.set(0, 1.7, 0);

  // Electric Zero-Emission Emerald Accent Stripes on Port & Starboard Hull Coamings
  for (const xSign of [-1, 1]) {
    const coaming = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.18, 0.65, 13.4)), whiteHullMat);
    coaming.position.set(xSign * 2.86, 1.95, 0);
    const eStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.22, 0.2, 11.6)), electricGlowMat);
    eStripe.position.set(xSign * 2.88, 1.44, 0);
    ferryGroup.add(coaming, eStripe);
  }

  // Fore & Aft Sloped Marine Boarding Ramps
  const rampGeo = reg.track(new THREE.BoxGeometry(3.2, 0.16, 1.4));
  const foreRamp = new THREE.Mesh(rampGeo, rampAmberMat);
  foreRamp.position.set(0, 2.02, 7.25);
  foreRamp.rotation.x = 0.58;
  const aftRamp = new THREE.Mesh(rampGeo, rampAmberMat);
  aftRamp.position.set(0, 2.02, -7.25);
  aftRamp.rotation.x = -0.58;

  // Sleek Panoramic Upper Passenger Lounge Superstructure
  const loungeBody = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.1, 1.65, 9.2)), whiteHullMat);
  loungeBody.position.set(0, 2.85, 0);
  loungeBody.castShadow = true;

  const loungeWindows = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.2, 0.66, 7.6)), loungeGlowMat);
  loungeWindows.position.set(0, 2.98, 0);

  const loungeRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.35, 0.18, 9.8)), fjordTealMat);
  loungeRoof.position.set(0, 3.74, 0);

  // Rooftop Solar & High-Voltage Battery Cooling Pods
  for (const zOff of [-2.9, 2.9]) {
    const solarPanel = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.8, 0.14, 2.3)), solarMat);
    solarPanel.position.set(0, 3.9, zOff);
    ferryGroup.add(solarPanel);
  }

  // Elevated Central Panoramic Navigation Bridge Wheelhouse
  const wheelhouse = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.4, 1.12, 2.6)), whiteHullMat);
  wheelhouse.position.set(0, 4.38, 0);
  wheelhouse.castShadow = true;
  const bridgeGlass = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.48, 0.44, 2.68)), loungeGlowMat);
  bridgeGlass.position.set(0, 4.5, 0);
  const bridgeRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.85, 0.16, 2.9)), whiteHullMat);
  bridgeRoof.position.set(0, 5.0, 0);

  // Mast, Spinning X-Band Radar Bar & Cyan Zero-Emission Navigation Strobe
  const mast = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.09, 0.13, 1.85, 8)), titaniumMat);
  mast.position.set(0, 5.95, 0);
  const radarBar = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.75, 0.12, 0.2)), titaniumMat);
  radarBar.position.set(0, 6.42, 0);
  const beacon = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.24, 10, 8)), beaconMat);
  beacon.position.set(0, 6.95, 0);

  // Crisp Twin-V Translucent White Catamaran Foam Wake Trailing Astern (-Z)
  const wakeVGeo = reg.track(new THREE.BufferGeometry());
  wakeVGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -1.95, 0.15, 5.0,
        -6.6, 0.15, -20.5,
        -3.9, 0.15, -20.5,
        1.95, 0.15, 5.0,
        3.9, 0.15, -20.5,
        6.6, 0.15, -20.5,
        -1.2, 0.14, -7.2,
        1.2, 0.14, -7.2,
        0, 0.14, -22.0,
      ]),
      3,
    ),
  );
  const wakeMesh = new THREE.Mesh(wakeVGeo, wakeFoamMat);

  ferryGroup.add(
    bridgeDeck,
    carDeckSurface,
    foreRamp,
    aftRamp,
    loungeBody,
    loungeWindows,
    loungeRoof,
    wheelhouse,
    bridgeGlass,
    bridgeRoof,
    mast,
    radarBar,
    beacon,
    wakeMesh,
  );

  return { ferryGroup, radarBar, beaconMat };
}

// ---------------------------------------------------------------------------
// 6. Master Living World Builder (Zero Humans, 100% Authentic Bridge Robotics)
// ---------------------------------------------------------------------------

export function buildLivingBridgeActors(cfg: LivingBridgeActorsConfig): LivingBridgeActorsHandle {
  const { scene, halfSpan, worldSpan, deckY, deckDepth, deckWidth, pylonTopY, titaniumMat, reg } = cfg;
  const rootGroup = new THREE.Group();
  rootGroup.name = 'tvt-living-bridge-actors';
  scene.add(rootGroup);

  const cableYTop = pylonTopY - 0.9;
  const cableYLow = deckY + 4.3;
  const cableZTop = 1.24;
  const cableZLow = deckWidth * 0.475;

  // 1. Twin Main Parabolic Suspension Cables + Backstays + Saddles + Vertical Hanger Ropes
  const { hangerRopeInst, hangerStationsU } = buildMainParabolicSuspensionCables(
    rootGroup,
    halfSpan,
    deckY,
    deckWidth,
    cableYTop,
    cableYLow,
    cableZTop,
    cableZLow,
    titaniumMat,
    reg,
  );

  // 2. Primary Non-Human Actor A: Articulated Main-Cable Climbing Inspection Robot
  const bot = buildCableClimbingRobot(rootGroup, titaniumMat, reg);
  const initialBotU = 0.24;
  const initialBotPos = evalMainParabolicCablePoint(
    initialBotU,
    1,
    halfSpan,
    cableYTop,
    cableYLow,
    cableZTop,
    cableZLow,
    new THREE.Vector3(),
  );
  bot.cableBotGroup.position.copy(initialBotPos);

  // 3. Primary Non-Human Actor B: Under-Deck Traveling Structural-Maintenance Gantry
  const gantry = buildUnderDeckMaintenanceGantry(rootGroup, deckWidth, titaniumMat, reg);
  const initialGantryX = 14.0;
  gantry.gantryGroup.position.set(initialGantryX, deckY - deckDepth * 0.5 - 0.05, 0);

  // 4. Articulated High-Speed Electric Freight Train + Heavy Freight Truck Convoy
  const { trainUnits, pantographSparkMat } = buildArticulatedFreightTrain(rootGroup, titaniumMat, reg);
  const heavyTrucks = buildHeavyConvoyTrucks(rootGroup, titaniumMat, reg);

  // Live Deck-Hugging Load-Wave Structural Pulse Indicators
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

  // 5. Autonomous Wind/LiDAR Bridge-Inspection Drone hovering beside North Pylon
  const drone = buildInspectionDrone(rootGroup, titaniumMat, reg);
  const initialDronePos = new THREE.Vector3(-32, 36.5, 11.5);
  drone.droneGroup.position.copy(initialDronePos);

  // 6. Nordic Fjord Zero-Emission Electric Ferry gliding under the main span
  const ferry = buildNordicElectricFerry(rootGroup, titaniumMat, reg);
  ferry.ferryGroup.position.set(16.0, 0.06, 9.0);

  // 7. Storm Gust Crosswind Streamline Streaks & Midspan TMD Active Stabilization Halo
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

  return {
    rootGroup,
    cableBotGroup: bot.cableBotGroup,
    cableBotRollers: bot.rollers,
    cableBotSensorArm: bot.sensorArm,
    cableBotStrobeAmberMat: bot.strobeAmberMat,
    cableBotStrobeCyanMat: bot.strobeCyanMat,
    ultrasonicRings: bot.ultrasonicRings,
    ultrasonicRingMat: bot.ultrasonicRingMat,
    ultrasonicConeMat: bot.ultrasonicConeMat,
    hangerScanCollar: bot.hangerScanCollar,
    hangerScanCollarMat: bot.hangerScanCollarMat,
    hangerRopeInst,
    hangerStationsU,
    underDeckGantryGroup: gantry.gantryGroup,
    gantryScanFanMat: gantry.scanFanMat,
    gantryScanBar: gantry.scanBar,
    gantryBeaconMat: gantry.beaconMat,
    droneGroup: drone.droneGroup,
    electricFerryGroup: ferry.ferryGroup,
    trainUnits,
    heavyTrucks,
    loadWaveGroup,
    loadWaveRings,
    loadWaveRingMat,
    loadWaveArcMat,
    pantographSparkMat,
    droneRotors: drone.rotors,
    droneStrobeMat: drone.strobeMat,
    droneGimbalGroup: drone.gimbalGroup,
    lidarFanMesh: drone.lidarFanMesh,
    lidarFanMat: drone.lidarFanMat,
    lidarSweepBar: drone.lidarSweepBar,
    ferryRadarBar: ferry.radarBar,
    ferryBeaconMat: ferry.beaconMat,
    gustStreaks,
    gustStreakMat,
    tmdHaloRing,
    tmdHaloMat,
    trainLeadX: -2.0,
    cableBotU: initialBotU,
    gantryX: initialGantryX,
    lastPhase: 'ambient',
    cableBotPos: initialBotPos,
    dronePos: initialDronePos,
    droneTargetPos: new THREE.Vector3(-32, 36.5, 11.5),
    droneLookTarget: new THREE.Vector3(-46, 36, 0),
    scratchA: new THREE.Vector3(),
    scratchB: new THREE.Vector3(),
    scratchC: new THREE.Vector3(),
    scratchD: new THREE.Vector3(),
    scratchE: new THREE.Vector3(),
    scratchMat4: new THREE.Matrix4(),
    scratchQuat: new THREE.Quaternion(),
    scratchEuler: new THREE.Euler(0, 0, 0, 'XYZ'),
    halfSpan,
    worldSpan,
    deckY,
    deckDepth,
    deckWidth,
    pylonTopY,
    cableYTop,
    cableYLow,
    cableZTop,
    cableZLow,
    telemetryOut: {
      trainCenterX: -12.0,
      trainSpanU: 0.37,
      loadWaveIntensity: 0.3,
      droneWorldPos: [initialDronePos.x, initialDronePos.y, initialDronePos.z],
      cableBotWorldPos: [initialBotPos.x, initialBotPos.y, initialBotPos.z],
      gantryWorldPos: [initialGantryX, deckY - deckDepth * 0.5, 0],
      ferryWorldPos: [16.0, 0.06, 9.0],
    },
  };
}

/**
 * Zero-allocation per-frame choreography updater for all non-human Living World bridge actors.
 */
export function updateLivingBridgeActors(
  handle: LivingBridgeActorsHandle,
  input: LivingBridgeUpdateInput,
): LivingBridgeTelemetryOutput {
  const dt = Math.min(0.05, Math.max(0, input.dt));
  const { animSec, phase, phaseElapsedSec, motionPaused, cutawayEnabled, cutawayCenterX, sampleDeck } = input;
  const choreo = evaluateBridgeChoreography(phase, animSec, phaseElapsedSec);

  // Instant scenic staging cues on phase switch so action reads cleanly immediately
  const phaseChanged = phase !== handle.lastPhase;
  if (phaseChanged) {
    handle.lastPhase = phase;
    if (phase === 'heavy-convoy') {
      handle.trainLeadX = 11.5;
      handle.gantryX = 0.0;
      for (let i = 0; i < handle.heavyTrucks.length; i++) {
        handle.heavyTrucks[i].x = 6.5 - i * 8.5;
      }
    } else if (phase === 'drone-scan') {
      handle.dronePos.set(-34.5, 42.5, 11.5);
    }
  }

  const moveStep = motionPaused ? 0 : dt;

  // -------------------------------------------------------------------------
  // 1. Dynamic Vertical Suspender Hanger Ropes (follow deck sag + hide in cutaway!)
  // -------------------------------------------------------------------------
  const anchorZ = handle.deckWidth * 0.475;
  let hCursor = 0;
  for (const zSign of [-1, 1] as const) {
    for (let i = 0; i < handle.hangerStationsU.length; i++) {
      const u = handle.hangerStationsU[i];
      evalMainParabolicCablePoint(
        u,
        zSign,
        handle.halfSpan,
        handle.cableYTop,
        handle.cableYLow,
        handle.cableZTop,
        handle.cableZLow,
        handle.scratchA,
      );
      const hiddenByCut = cutawayEnabled && zSign > 0 && Math.abs(handle.scratchA.x - cutawayCenterX) < 9.5;
      if (hiddenByCut) {
        handle.scratchMat4.makeScale(0, 0, 0);
        handle.hangerRopeInst.setMatrixAt(hCursor++, handle.scratchMat4);
      } else {
        const disp = sampleDeck(u, animSec);
        const twistLift = Math.sin(disp.twistRad) * (zSign * anchorZ);
        handle.scratchB.set(handle.scratchA.x, handle.deckY + 0.25 - disp.yDrop + twistLift, zSign * anchorZ);
        handle.scratchC.subVectors(handle.scratchA, handle.scratchB);
        const len = handle.scratchC.length();
        handle.scratchD.copy(handle.scratchB).addScaledVector(handle.scratchC, 0.5);
        if (len > 1e-4) {
          handle.scratchC.multiplyScalar(1 / len);
          handle.scratchQuat.setFromUnitVectors(UP_AXIS, handle.scratchC);
        } else {
          handle.scratchQuat.identity();
        }
        handle.scratchMat4.compose(
          handle.scratchD,
          handle.scratchQuat,
          handle.scratchE.set(1, Math.max(0.05, len), 1),
        );
        handle.hangerRopeInst.setMatrixAt(hCursor++, handle.scratchMat4);
      }
    }
  }
  handle.hangerRopeInst.instanceMatrix.needsUpdate = true;

  // -------------------------------------------------------------------------
  // 2. Primary Non-Human Actor A: Articulated Main-Cable Climbing Inspection Robot
  // -------------------------------------------------------------------------
  let targetBotU = 0.24 + Math.sin(animSec * 0.22 * choreo.cableBotSpeedScale) * 0.11;
  if (choreo.cableBotMode === 'midspan-load-track') {
    targetBotU = 0.44 + Math.sin(animSec * 0.32) * 0.08;
  } else if (choreo.cableBotMode === 'storm-clamp-monitor') {
    targetBotU = 0.25 + Math.sin(animSec * 0.65) * 0.02;
  } else if (choreo.cableBotMode === 'pylon-crown-sync') {
    targetBotU = 0.14 + Math.sin(animSec * 0.36) * 0.06;
  }

  const prevBotU = handle.cableBotU;
  handle.cableBotU = dt === 0 ? targetBotU : dampValue(handle.cableBotU, targetBotU, 2.4, dt);
  const botVelocity = dt > 1e-4 ? (handle.cableBotU - prevBotU) / dt : 0;

  // Exact analytical position & orthonormal tangent basis on front (+Z) main parabolic cable
  evalMainParabolicCablePoint(
    handle.cableBotU,
    1,
    handle.halfSpan,
    handle.cableYTop,
    handle.cableYLow,
    handle.cableZTop,
    handle.cableZLow,
    handle.cableBotPos,
  );
  // Subtle storm-induced cable oscillation coupling
  if (choreo.windGustIntensity > 0.35) {
    handle.cableBotPos.y += Math.sin(animSec * 6.5) * 0.12 * choreo.windGustIntensity;
  }
  handle.cableBotGroup.position.copy(handle.cableBotPos);

  // ex = unit tangent (+X), ey = normalize(Z_WORLD x ex) (always +Y upward!), ez = normalize(ex x ey)
  evalMainParabolicCableTangent(
    handle.cableBotU,
    1,
    handle.halfSpan,
    handle.cableYTop,
    handle.cableYLow,
    handle.cableZTop,
    handle.cableZLow,
    handle.scratchA,
  );
  handle.scratchB.crossVectors(Z_WORLD_AXIS, handle.scratchA).normalize();
  handle.scratchC.crossVectors(handle.scratchA, handle.scratchB).normalize();
  handle.scratchMat4.makeBasis(handle.scratchA, handle.scratchB, handle.scratchC);
  handle.cableBotGroup.quaternion.setFromRotationMatrix(handle.scratchMat4);

  // Spin 8 motorized cable-gripping roller wheels proportionally to climb speed + subtle idle drive
  const wheelSpinStep = (Math.abs(botVelocity) * 42.0 + 3.2 * choreo.cableBotSpeedScale) * moveStep;
  for (let i = 0; i < handle.cableBotRollers.length; i++) {
    handle.cableBotRollers[i].rotation.z += (i % 2 === 0 ? -1 : 1) * wheelSpinStep;
  }

  // Articulate ventral NDT ultrasonic sensor arm vertically downward (counter-pitched to cable slope!)
  const cablePitchRad = Math.atan2(handle.scratchA.y, Math.max(0.01, handle.scratchA.x));
  handle.cableBotSensorArm.rotation.z = -cablePitchRad + Math.sin(animSec * 1.9) * 0.14;
  handle.cableBotSensorArm.rotation.x = Math.cos(animSec * 1.4) * 0.12;

  // Pulse amber hazard strobe + cyan ultrasonic NDT telemetry strobe
  const amberFlash = 0.5 + 0.5 * Math.sin(animSec * (phase === 'storm-gust' ? 14.0 : 6.5));
  handle.cableBotStrobeAmberMat.emissiveIntensity = 1.4 + amberFlash * 2.8;
  handle.cableBotStrobeCyanMat.color.set(Math.sin(animSec * 9.5) > 0.2 ? '#a5f3fc' : '#06b6d4');

  // 3 Concentric Pulsing Cyan Ultrasonic Crack-Detection Rings expanding along the parabolic cable
  handle.ultrasonicRingMat.opacity = 0.36 + choreo.ultrasonicPulseOpacity * 0.54;
  handle.ultrasonicConeMat.opacity = 0.16 + choreo.ultrasonicPulseOpacity * 0.26;
  if (phase === 'heavy-convoy') {
    handle.ultrasonicRingMat.color.set('#38bdf8');
  } else if (phase === 'storm-gust') {
    handle.ultrasonicRingMat.color.set('#67e8f9');
  } else {
    handle.ultrasonicRingMat.color.set('#22d3ee');
  }
  for (let i = 0; i < handle.ultrasonicRings.length; i++) {
    const ring = handle.ultrasonicRings[i];
    const wave01 = (animSec * 1.15 + i * 0.333) % 1.0;
    const xWave = (wave01 - 0.5) * 6.4;
    const radialScale = 0.72 + wave01 * 1.28;
    ring.position.set(xWave, 0, 0);
    ring.scale.set(1, radialScale, radialScale);
  }

  // Dynamic Vertical Hanger-Rope Ultrasonic Scan Collar zipping down the nearest hanger rope!
  let nearestStationU = handle.hangerStationsU[0];
  let bestDist = Infinity;
  for (let i = 0; i < handle.hangerStationsU.length; i++) {
    const d = Math.abs(handle.hangerStationsU[i] - handle.cableBotU);
    if (d < bestDist) {
      bestDist = d;
      nearestStationU = handle.hangerStationsU[i];
    }
  }
  evalMainParabolicCablePoint(
    nearestStationU,
    1,
    handle.halfSpan,
    handle.cableYTop,
    handle.cableYLow,
    handle.cableZTop,
    handle.cableZLow,
    handle.scratchD,
  );
  const hangerHiddenByCut = cutawayEnabled && Math.abs(handle.scratchD.x - cutawayCenterX) < 9.5;
  handle.hangerScanCollar.visible = !hangerHiddenByCut;
  if (!hangerHiddenByCut) {
    const scanDrop01 = (animSec * 0.85) % 1.0;
    const hangerDeckDisp = sampleDeck(nearestStationU, animSec);
    const yBottom = handle.deckY + 0.5 - hangerDeckDisp.yDrop;
    const yScan = handle.scratchD.y + (yBottom - handle.scratchD.y) * scanDrop01;
    const zScan = handle.scratchD.z + (anchorZ - handle.scratchD.z) * scanDrop01;
    handle.hangerScanCollar.position.set(handle.scratchD.x, yScan, zScan);
    const pulseS = 0.85 + 0.45 * Math.sin(scanDrop01 * Math.PI);
    handle.hangerScanCollar.scale.set(pulseS, 1, pulseS);
    handle.hangerScanCollarMat.opacity = Math.sin(scanDrop01 * Math.PI) * choreo.ultrasonicPulseOpacity * 0.92;
  }

  // -------------------------------------------------------------------------
  // 3. Articulated High-Speed Electric Freight Train + Heavy Convoy + Load Wave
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

  // Heavy Freight Convoy Trucks riding lane -1.35 (driving live deck bend!)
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
      tr.group.scale.setScalar(convoyProminent ? 1.24 : 1.04);
    }
    const flash = 0.5 + 0.5 * Math.sin(animSec * (convoyProminent ? 12.0 : 5.5) + i * 2.1);
    tr.beaconMat.emissiveIntensity = 1.2 + flash * (convoyProminent ? 3.2 : 1.6);
  }

  // Dynamic Deck Load-Wave Indicator tracking directly beneath the moving train/convoy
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
      const wavePhase = (animSec * (1.2 + waveStr) + i * 0.33) % 1.0;
      const s = 0.88 + wavePhase * (0.28 + waveStr * 0.26);
      ring.scale.set(s, s, 1);
    }
  }

  // -------------------------------------------------------------------------
  // 4. Primary Non-Human Actor B: Under-Deck Traveling Structural-Maintenance Gantry
  // -------------------------------------------------------------------------
  let targetGantryX = 14.0 + Math.sin(animSec * 0.24) * 14.0;
  if (choreo.gantryMode === 'convoy-deflection-lock') {
    targetGantryX = Math.max(-28, Math.min(28, trainCenterX));
  } else if (choreo.gantryMode === 'tmd-damp-scan') {
    targetGantryX = Math.sin(animSec * 0.55) * 6.0;
  } else if (choreo.gantryMode === 'pier-clearance-audit') {
    targetGantryX = -26.0 + Math.sin(animSec * 0.35) * 8.0;
  }

  // Smoothly park gantry clear of the open box-girder cutaway bay when cutaway is active
  if (cutawayEnabled && Math.abs(targetGantryX - cutawayCenterX) < 12.5) {
    targetGantryX = cutawayCenterX >= 0 ? cutawayCenterX - 13.5 : cutawayCenterX + 13.5;
  }
  targetGantryX = Math.max(-38.5, Math.min(38.5, targetGantryX));
  handle.gantryX = dt === 0 ? targetGantryX : dampValue(handle.gantryX, targetGantryX, 3.0, dt);

  const gantryU = Math.max(0, Math.min(1, (handle.gantryX + handle.halfSpan) / handle.worldSpan));
  const gantryDisp = sampleDeck(gantryU, animSec);
  const gantryY = handle.deckY - handle.deckDepth * 0.5 - 0.1 - gantryDisp.yDrop;
  handle.underDeckGantryGroup.position.set(handle.gantryX, gantryY, 0);
  handle.underDeckGantryGroup.rotation.set(gantryDisp.twistRad, 0, 0);

  handle.gantryScanFanMat.opacity = 0.16 + choreo.gantryScanOpacity * 0.34;
  handle.gantryScanBar.position.x = Math.sin(animSec * 3.8) * 1.15;
  handle.gantryBeaconMat.emissiveIntensity = 1.4 + 2.2 * (0.5 + 0.5 * Math.sin(animSec * 7.5));

  // -------------------------------------------------------------------------
  // 5. Autonomous Wind/LiDAR Bridge-Inspection Drone Hovering Beside Pylon
  // -------------------------------------------------------------------------
  if (choreo.droneMode === 'pylon-lidar-scan') {
    const ascendY = 30.0 + choreo.lidarScanSweep01 * 22.0;
    const orbitAng = animSec * 0.72;
    handle.droneTargetPos.set(
      -handle.halfSpan + 10.2 + Math.cos(orbitAng) * 3.8,
      ascendY,
      10.8 + Math.sin(orbitAng) * 4.2,
    );
    handle.droneLookTarget.set(-handle.halfSpan, ascendY - 0.8, 0.5);
  } else if (choreo.droneMode === 'convoy-escort') {
    const escortX = Math.max(-30, Math.min(26, trainCenterX + 5.0));
    handle.droneTargetPos.set(escortX, handle.deckY + 10.8 + Math.sin(animSec * 1.8) * 1.4, 12.5);
    handle.droneLookTarget.set(escortX - 3.0, handle.deckY + 1.0, 1.5);
  } else if (choreo.droneMode === 'wind-hold') {
    handle.droneTargetPos.set(
      -31.0 + Math.sin(animSec * 3.2) * 1.1,
      36.5 + Math.cos(animSec * 2.7) * 0.9,
      12.8 + Math.sin(animSec * 2.1) * 0.8,
    );
    handle.droneLookTarget.set(-handle.halfSpan, 35.6, 0);
  } else {
    // Hovering actively beside the North Pylon & parabolic cable crawler (hero framed in default + Tour Stop 1!)
    handle.droneTargetPos.set(
      -31.5 + Math.sin(animSec * 0.55) * 4.8,
      37.5 + Math.sin(animSec * 0.95) * 2.6,
      11.8 + Math.cos(animSec * 0.55) * 3.2,
    );
    handle.droneLookTarget.set(-handle.halfSpan, 35.5, 0.5);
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

  handle.droneGimbalGroup.lookAt(handle.droneLookTarget);
  handle.lidarFanMesh.visible = choreo.lidarFanOpacity > 0.04;
  handle.lidarSweepBar.visible = handle.lidarFanMesh.visible;
  handle.lidarFanMat.opacity = choreo.lidarFanOpacity;
  handle.lidarSweepBar.position.y = (choreo.lidarScanSweep01 - 0.5) * 4.4;

  // -------------------------------------------------------------------------
  // 6. Nordic Fjord Zero-Emission Electric Ferry Gliding Under the Main Span
  // -------------------------------------------------------------------------
  const ferryLoop = (animSec * 1.65 * choreo.boatSpeedScale + 21.0) % 52.0;
  const ferryX = 12.5 + ferryLoop * 0.18;
  const ferryZ = -18.0 + ferryLoop * 1.05;
  const swellAmp = phase === 'storm-gust' ? 0.22 : 0.08;
  handle.electricFerryGroup.position.set(ferryX, Math.sin(animSec * 1.9) * swellAmp, ferryZ);
  handle.electricFerryGroup.rotation.set(
    Math.sin(animSec * 1.5) * (swellAmp * 0.28),
    Math.atan2(0.18, 1.05),
    Math.cos(animSec * 1.7) * (swellAmp * 0.35),
  );
  handle.ferryRadarBar.rotation.y = animSec * 3.6;
  handle.ferryBeaconMat.emissiveIntensity = 1.6 + 1.4 * (0.5 + 0.5 * Math.sin(animSec * 5.0));

  // -------------------------------------------------------------------------
  // 7. Storm Gust Crosswind Streamlines & TMD Active Stabilization Halo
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
  handle.telemetryOut.cableBotWorldPos[0] = handle.cableBotPos.x;
  handle.telemetryOut.cableBotWorldPos[1] = handle.cableBotPos.y;
  handle.telemetryOut.cableBotWorldPos[2] = handle.cableBotPos.z;
  handle.telemetryOut.gantryWorldPos[0] = handle.gantryX;
  handle.telemetryOut.gantryWorldPos[1] = gantryY;
  handle.telemetryOut.gantryWorldPos[2] = 0;
  handle.telemetryOut.ferryWorldPos[0] = ferryX;
  handle.telemetryOut.ferryWorldPos[1] = handle.electricFerryGroup.position.y;
  handle.telemetryOut.ferryWorldPos[2] = ferryZ;
  return handle.telemetryOut;
}
