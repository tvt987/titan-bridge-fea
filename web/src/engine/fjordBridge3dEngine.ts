import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  SkyDiurnalPMREM,
  DisposableRegistry,
  StudioStageRuntime,
  HoverCalloutManager,
  MeasurementRulerTool,
  createArchitecturalConcretePbr,
  createBrushedMetalPbr,
  createForgedCarbonPbr,
  createTerrainHeightSplatPbr,
  createAtmosphericSkyMaterial,
  createWaterFresnelMaterial,
  createSectionCutawayMaterial,
  createVolumetricFieldMaterial,
  updateSkyUniforms,
  updateWaterUniforms,
  updateSectionCutawayUniforms,
  updateVolumetricFieldUniforms,
  evaluateDiurnalAtmosphere,
  dampValue,
  dampVector3,
  type CalloutAnchor,
  type ProjectedCalloutPin,
  type ProjectedMeasurement,
  type PbrTextureStack,
} from '../graphics';
import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from './structuralFea';
import { getStayCableSpanRatio } from './structuralFea';

export type CameraPreset = 'FJORD_SPAN' | 'PYLON_CROWN' | 'DECK_ROADWAY' | 'BOX_CUTAWAY' | 'SHIP_CHANNEL';
export type LightingPreset = 'golden' | 'storm' | 'daylight' | 'night';
export type FieldOverlayMode = 'von-mises' | 'bending-moment' | 'axial-cable' | 'retrofit-diff' | 'archviz';
export type InteractionTool = 'inspect' | 'snap-cable' | 'drop-convoy' | 'measure';

export interface PickedBridgeElement {
  readonly id: string;
  readonly kind: 'pylon' | 'deck' | 'cable' | 'tmd' | 'bearing';
  readonly label: string;
  readonly index?: number;
  readonly spanRatio?: number;
  readonly worldPos: readonly [number, number, number];
}

export interface BridgeSceneState {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  cameraPreset: CameraPreset;
  lightingPreset: LightingPreset;
  timeOfDayHours: number;
  fieldMode: FieldOverlayMode;
  cutawayEnabled: boolean;
  cutawayStationRatio: number; // 0.15..0.85
  showWindRibbons: boolean;
  transientTimeSec: number; // 0..60
  transientPlaying: boolean;
  motionPaused: boolean;
  selectedElementId: string | null;
  interactionTool: InteractionTool;
}

export interface StageHudSnapshot {
  readonly fps: number;
  readonly renderTier: 'high-gpu' | 'balanced-swiftshader';
  readonly activeTriangles: number;
  readonly drawCalls: number;
  readonly calloutPins: readonly ProjectedCalloutPin[];
  readonly measurements: readonly ProjectedMeasurement[];
}

export const LIGHTING_PRESET_HOURS: Readonly<Record<LightingPreset, number>> = {
  golden: 17.25,
  storm: 14.4,
  daylight: 12.5,
  night: 20.5,
};

const WORLD_SPAN = 92.0; // Main span world units (-46 .. +46)
const HALF_SPAN = WORLD_SPAN * 0.5;
const APPROACH_SPAN = 42.0;
const DECK_Y = 14.5;
const DECK_WIDTH = 5.8;
const DECK_DEPTH = 1.32;
const PYLON_TOP_Y = 56.0;
const PYLON_NECK_Y = 42.5;
const STAY_COUNT = 24;
const SEG_COUNT_VISUAL = 28;

// Hoisted static zero-allocation axis & math helpers (ZERO per-frame allocations!)
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);

// ---------------------------------------------------------------------------
// Custom Procedural PBR Stack #5: Nordic 4-Lane Highway Asphalt & Lane Markings
// ---------------------------------------------------------------------------

function createHighwayAsphaltPbr(registry: DisposableRegistry): PbrTextureStack {
  const size = 256;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const normal = new Uint8Array(new ArrayBuffer(size * size * 4));

  const hash = (x: number, y: number): number => {
    let h = (x * 374761393 + y * 668265263 + 1442695041) | 0;
    h = ((h ^ (h >>> 13)) * 1274126177) | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = hash(x, y) * 0.1 + hash(x >> 1, y >> 1) * 0.08;
      const laneWear =
        Math.exp(-Math.pow((v - 0.18) / 0.055, 2)) +
        Math.exp(-Math.pow((v - 0.36) / 0.055, 2)) +
        Math.exp(-Math.pow((v - 0.64) / 0.055, 2)) +
        Math.exp(-Math.pow((v - 0.82) / 0.055, 2));

      let r = 0.13 + grain - laneWear * 0.025;
      let g = 0.14 + grain - laneWear * 0.025;
      let b = 0.16 + grain - laneWear * 0.02;
      let rg = 0.78 - laneWear * 0.16 + grain * 0.2;

      const isCenterLine = Math.abs(v - 0.488) < 0.009 || Math.abs(v - 0.512) < 0.009;
      const dash = (u * 4) % 1 < 0.45;
      const isLaneDash = dash && (Math.abs(v - 0.27) < 0.008 || Math.abs(v - 0.73) < 0.008);
      const isEdgeLine = Math.abs(v - 0.065) < 0.011 || Math.abs(v - 0.935) < 0.011;

      if (isCenterLine) {
        r = 0.94;
        g = 0.72;
        b = 0.16;
        rg = 0.52;
      } else if (isLaneDash || isEdgeLine) {
        r = 0.92;
        g = 0.94;
        b = 0.96;
        rg = 0.5;
      }

      const idx = (y * size + x) * 4;
      albedo[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      albedo[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      albedo[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      albedo[idx + 3] = 255;

      const rb = Math.max(0, Math.min(255, Math.round(rg * 255)));
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      const nx = (hash(x + 1, y) - hash(x - 1, y)) * 0.24;
      const ny = (hash(x, y + 1) - hash(x, y - 1)) * 0.24;
      const inv = 1 / Math.hypot(nx, ny, 1);
      normal[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      normal[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      normal[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normal[idx + 3] = 255;
    }
  }

  const wrap = (buf: Uint8Array<ArrayBuffer>, cs: THREE.ColorSpace): THREE.DataTexture => {
    const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = cs;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  const map = wrap(albedo, THREE.SRGBColorSpace);
  const normalMap = wrap(normal, THREE.NoColorSpace);
  const roughnessMap = wrap(rough, THREE.NoColorSpace);
  registry.trackMany([map, normalMap, roughnessMap]);

  const stack: PbrTextureStack = {
    id: 'highway-asphalt',
    size,
    map,
    normalMap,
    roughnessMap,
    setRepeat(rx: number, ry: number) {
      map.repeat.set(rx, ry);
      normalMap.repeat.set(rx, ry);
      roughnessMap.repeat.set(rx, ry);
      return stack;
    },
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
  return stack;
}

// ---------------------------------------------------------------------------
// Instanced Continuous Bridge Von Mises / Moment / Retrofit Diff Stress Shader
// ---------------------------------------------------------------------------

const BRIDGE_STRESS_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vSpanU;

  uniform float uHalfSpan;

  void main() {
    vec4 localPos = vec4(position, 1.0);
    vec3 localNorm = normal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNorm = mat3(instanceMatrix) * localNorm;
    #endif
    vec4 wp = modelMatrix * localPos;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNorm);
    vSpanU = clamp((wp.x + uHalfSpan) / (2.0 * uHalfSpan), 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BRIDGE_STRESS_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSegmentStress[28];
  uniform float uOverlayMix;
  uniform float uDiffMode;
  uniform float uCutEnabled;
  uniform float uCutCenterX;
  uniform float uCutHalfWidth;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientColor;
  uniform vec3 uBaseSteelColor;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vSpanU;

  vec3 engineeringHeatmap(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 c0 = vec3(0.08, 0.30, 0.72);
    vec3 c1 = vec3(0.04, 0.72, 0.64);
    vec3 c2 = vec3(0.96, 0.72, 0.14);
    vec3 c3 = vec3(0.95, 0.16, 0.18);
    if (t < 0.35) return mix(c0, c1, t / 0.35);
    if (t < 0.72) return mix(c1, c2, (t - 0.35) / 0.37);
    return mix(c2, c3, (t - 0.72) / 0.28);
  }

  vec3 retrofitDiffPalette(float t) {
    vec3 c0 = vec3(0.06, 0.80, 0.56);
    vec3 c1 = vec3(0.12, 0.58, 0.84);
    vec3 c2 = vec3(0.94, 0.54, 0.16);
    return t < 0.5 ? mix(c0, c1, t * 2.0) : mix(c1, c2, (t - 0.5) * 2.0);
  }

  float sampleStress(float u) {
    float fIdx = clamp(u * 27.0, 0.0, 27.0);
    int i0 = int(floor(fIdx));
    int i1 = min(27, i0 + 1);
    float frac = fIdx - float(i0);
    float s0 = 0.2;
    float s1 = 0.2;
    for (int i = 0; i < 28; i++) {
      if (i == i0) s0 = uSegmentStress[i];
      if (i == i1) s1 = uSegmentStress[i];
    }
    return mix(s0, s1, frac);
  }

  void main() {
    if (uCutEnabled > 0.5 && abs(vWorldPos.x - uCutCenterX) < uCutHalfWidth && vWorldPos.z > -0.3) {
      discard;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);
    float diff = max(dot(N, L), 0.0);
    vec3 H = normalize(V + L);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * 0.42;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    float stress = sampleStress(vSpanU);
    float contour = smoothstep(0.87, 0.98, abs(sin(stress * 28.2743 + vWorldPos.x * 0.12)));
    float yieldPulse = smoothstep(0.76, 0.94, stress) * (0.55 + 0.45 * sin(uTime * 5.8 - vSpanU * 14.0));

    vec3 heatCol = uDiffMode > 0.5 ? retrofitDiffPalette(stress) : engineeringHeatmap(stress);
    heatCol += vec3(1.0, 0.95, 0.84) * (contour * 0.24 + yieldPulse * 0.52);

    vec3 steelLit = uBaseSteelColor * (uAmbientColor * 0.55 + uSunColor * diff * 0.92) + uSunColor * spec;
    vec3 heatLit = heatCol * (0.68 + diff * 0.36 + fresnel * 0.25) + uSunColor * spec * 0.45;

    float topDamp = smoothstep(0.65, 0.92, N.y) * 0.52;
    float effectiveMix = clamp(uOverlayMix * (1.0 - topDamp), 0.0, 0.95);
    vec3 finalCol = mix(steelLit, heatLit, effectiveMix);

    if (uCutEnabled > 0.5) {
      float edgeDist = abs(abs(vWorldPos.x - uCutCenterX) - uCutHalfWidth);
      if (edgeDist < 0.46 && vWorldPos.z > -0.4) {
        finalCol = mix(finalCol, vec3(0.95, 0.74, 0.34) * 1.35, 1.0 - edgeDist / 0.46);
      }
    }

    gl_FragColor = vec4(finalCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createBridgeStressMaterial(): THREE.ShaderMaterial {
  const arr = new Array<number>(28).fill(0.35);
  const mat = new THREE.ShaderMaterial({
    vertexShader: BRIDGE_STRESS_VERTEX_SHADER,
    fragmentShader: BRIDGE_STRESS_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uHalfSpan: { value: HALF_SPAN },
      uSegmentStress: { value: arr },
      uOverlayMix: { value: 0.76 },
      uDiffMode: { value: 0.0 },
      uCutEnabled: { value: 0.0 },
      uCutCenterX: { value: 0.0 },
      uCutHalfWidth: { value: 9.2 },
      uSunDirection: { value: new THREE.Vector3(-0.7, 0.35, -0.5).normalize() },
      uSunColor: { value: new THREE.Color('#ffb464') },
      uAmbientColor: { value: new THREE.Color('#9eb4d4') },
      uBaseSteelColor: { value: new THREE.Color('#39475a') },
    },
  });
  mat.userData.tvtCustomShader = 'VolumetricFieldGLSL:von-mises-fea';
  return mat;
}

function createAeroBoxDeckGeometry(segLength: number, width: number, depth: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0.08);
  shape.lineTo(-hw * 0.78, hd);
  shape.lineTo(hw * 0.78, hd);
  shape.lineTo(hw, 0.08);
  shape.lineTo(hw * 0.64, -hd);
  shape.lineTo(-hw * 0.64, -hd);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: segLength,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-segLength * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

const CAMERA_PRESETS: Readonly<Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }>> = {
  FJORD_SPAN: { pos: [-14, 34, 122], target: [0, 21, -2] },
  PYLON_CROWN: { pos: [-22, 44, 36], target: [-46, 36, 0] },
  DECK_ROADWAY: { pos: [-38, 17.8, 4.8], target: [16, 15.6, 0] },
  BOX_CUTAWAY: { pos: [3.2, 15.8, 8.6], target: [0.0, 14.4, -0.35] },
  SHIP_CHANNEL: { pos: [18, 8.0, 48], target: [-4, 17.0, -2] },
};

export interface FjordBridgeEngineCallbacks {
  onPickElement?: (element: PickedBridgeElement) => void;
  onHoverElement?: (element: PickedBridgeElement | null) => void;
  onHudUpdate?: (snapshot: StageHudSnapshot) => void;
}

interface StayCableMeta {
  readonly index: number;
  readonly anchorX: number;
  readonly pylonX: number;
  readonly pylonAnchorY: number;
}

interface VehicleState {
  lane: number;
  x: number;
  speed: number;
  isTruck: boolean;
}

export class FjordBridge3DEngine {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly runtime: StudioStageRuntime;
  public readonly controls: OrbitControls;

  private readonly pmrem: SkyDiurnalPMREM;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly deckStressMat: THREE.ShaderMaterial;
  private readonly cutawayMat: THREE.ShaderMaterial;
  private readonly windRibbonMat: THREE.ShaderMaterial;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly moonLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;

  // Instanced Bridge Assemblies
  private readonly deckBoxInst: THREE.InstancedMesh;
  private readonly deckRoadInst: THREE.InstancedMesh;
  private readonly deckBarrierInst: THREE.InstancedMesh;
  private readonly lampPoleInst: THREE.InstancedMesh;
  private readonly lampArmInst: THREE.InstancedMesh;
  private readonly lampHeadInst: THREE.InstancedMesh;

  private readonly stayMeta: StayCableMeta[] = [];
  private readonly stayCableInst: THREE.InstancedMesh;
  private readonly collarInst: THREE.InstancedMesh;
  private readonly snappedStubInst: THREE.InstancedMesh;
  private readonly cableHitInst: THREE.InstancedMesh;
  private readonly deckHitInst: THREE.InstancedMesh;

  private readonly pickTargets: THREE.Object3D[] = [];
  private readonly calloutAnchors: CalloutAnchor[] = [];
  private readonly calloutManager = new HoverCalloutManager();
  private readonly rulerTool = new MeasurementRulerTool();

  // Animated groups & cutaway materials (lightweight baked emissive trim -> 0 dynamic PointLight cost!)
  private readonly cutawayGroup = new THREE.Group();
  private readonly cutawayOuterShell: THREE.Mesh;
  private readonly cutawayDiaphragmMat: THREE.MeshStandardMaterial;
  private readonly cutawayTendonMat: THREE.MeshStandardMaterial;
  private readonly tmdPendulumGroup = new THREE.Group();
  private readonly cfrpLaminateGroup = new THREE.Group();
  private readonly windRibbonGroup = new THREE.Group();
  private readonly heavyPointConvoyGroup = new THREE.Group();
  private readonly cargoShipGroup = new THREE.Group();
  private readonly patrolBoatGroup = new THREE.Group();

  // Instanced traffic
  private readonly truckCabInst: THREE.InstancedMesh;
  private readonly truckTrailerInst: THREE.InstancedMesh;
  private readonly carBodyInst: THREE.InstancedMesh;
  private readonly vehicles: VehicleState[] = [];

  private readonly lampGlowMat: THREE.MeshStandardMaterial;
  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly pylonFloodMat: THREE.MeshStandardMaterial;
  private readonly tmdGlowMat: THREE.MeshStandardMaterial;

  // Hoisted zero-allocation scratch objects for rAF
  private readonly scratchEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  private readonly scratchVecE = new THREE.Vector3();

  private state: BridgeSceneState;
  private callbacks: FjordBridgeEngineCallbacks;
  private camTargetPos = new THREE.Vector3(...CAMERA_PRESETS.FJORD_SPAN.pos);
  private camTargetLook = new THREE.Vector3(...CAMERA_PRESETS.FJORD_SPAN.target);
  private cameraAnimating = false;
  private hoveredId: string | null = null;
  private rulerDraftActive = false;
  private lastHudPushSec = -1;
  private lastLightingKey = '';
  private pointerDownPos = { x: 0, y: 0 };
  private disposed = false;

  public constructor(
    container: HTMLElement,
    initialState: BridgeSceneState,
    callbacks: FjordBridgeEngineCallbacks = {},
  ) {
    this.state = initialState;
    this.callbacks = callbacks;

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.4, 1100);
    this.camera.position.set(...CAMERA_PRESETS[initialState.cameraPreset].pos);

    this.runtime = new StudioStageRuntime({
      container,
      scene: this.scene,
      camera: this.camera,
      hasRaycast: true,
      enablePostBloomOnHighGpu: true,
      bloomOptions: { strength: 0.25, radius: 0.42, threshold: 1.06 },
      swiftshaderMinFrameIntervalMs: 110,
      swiftshaderMaxDpr: 0.85,
    });

    const reg = this.runtime.registry;

    // 1. Diurnal PMREM IBL + Lighting Rig + Horizon-Matched Fog
    this.pmrem = new SkyDiurnalPMREM(this.runtime.renderer, 'vernal');
    this.fog = new THREE.FogExp2('#f39c55', 0.00054);
    this.scene.fog = this.fog;

    this.sunLight = new THREE.DirectionalLight('#ffb464', 2.95);
    this.sunLight.castShadow = true;
    const smSize = this.runtime.tierProfile.shadowMapSize;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -45;
    this.sunLight.shadow.bias = -0.00045;
    this.scene.add(this.sunLight);

    this.moonLight = new THREE.DirectionalLight('#9bb8eb', 0.25);
    this.scene.add(this.moonLight);

    this.hemiLight = new THREE.HemisphereLight('#c49888', '#3c342e', 0.84);
    this.scene.add(this.hemiLight);

    // 2. Procedural PBR Material Foundry (6 stacks => 20+ unique textures)
    const concretePbr = createArchitecturalConcretePbr({ size: 512, seed: 211, repeatX: 2, repeatY: 6, registry: reg });
    const terrainPbr = createTerrainHeightSplatPbr({ size: 512, seed: 917, biome: 'alpine-fjord', repeatX: 3, repeatY: 3, registry: reg });
    const titaniumPbr = createBrushedMetalPbr({ size: 256, seed: 309, preset: 'brushed-titanium', repeatX: 2, repeatY: 2, registry: reg });
    const bronzePbr = createBrushedMetalPbr({ size: 256, seed: 344, preset: 'champagne-gold', repeatX: 2, repeatY: 2, registry: reg });
    const carbonPbr = createForgedCarbonPbr({ size: 256, seed: 512, pattern: 'twill', repeatX: 6, repeatY: 2, registry: reg });
    const asphaltPbr = createHighwayAsphaltPbr(reg);

    const concreteMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: concretePbr.map,
        normalMap: concretePbr.normalMap,
        roughnessMap: concretePbr.roughnessMap,
        roughness: 0.84,
        metalness: 0.05,
      }),
    );
    const titaniumMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: titaniumPbr.map,
        normalMap: titaniumPbr.normalMap,
        roughnessMap: titaniumPbr.roughnessMap,
        metalnessMap: titaniumPbr.metalnessMap,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );
    const bronzeMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: bronzePbr.map,
        normalMap: bronzePbr.normalMap,
        roughnessMap: bronzePbr.roughnessMap,
        metalnessMap: bronzePbr.metalnessMap,
        roughness: 0.22,
        metalness: 0.92,
      }),
    );
    // Dedicated interior cutaway materials with clean self-lit metallic sheen (0 PointLight cost!)
    this.cutawayDiaphragmMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: titaniumPbr.map,
        normalMap: titaniumPbr.normalMap,
        roughnessMap: titaniumPbr.roughnessMap,
        metalnessMap: titaniumPbr.metalnessMap,
        color: '#dbe6f4',
        emissive: new THREE.Color('#476285'),
        emissiveIntensity: 0.48,
        roughness: 0.28,
        metalness: 0.76,
      }),
    );
    this.cutawayTendonMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: bronzePbr.map,
        normalMap: bronzePbr.normalMap,
        roughnessMap: bronzePbr.roughnessMap,
        metalnessMap: bronzePbr.metalnessMap,
        color: '#f5d28c',
        emissive: new THREE.Color('#9c6e26'),
        emissiveIntensity: 0.52,
        roughness: 0.22,
        metalness: 0.88,
      }),
    );
    const carbonMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: carbonPbr.map,
        normalMap: carbonPbr.normalMap,
        roughnessMap: carbonPbr.roughnessMap,
        metalnessMap: carbonPbr.metalnessMap,
        roughness: 0.32,
        metalness: 0.48,
      }),
    );
    const asphaltMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: asphaltPbr.map,
        normalMap: asphaltPbr.normalMap,
        roughnessMap: asphaltPbr.roughnessMap,
        roughness: 0.84,
        metalness: 0.04,
      }),
    );
    const terrainMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: terrainPbr.map,
        normalMap: terrainPbr.normalMap,
        roughnessMap: terrainPbr.roughnessMap,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );

    this.lampGlowMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#ffefcc',
        emissive: new THREE.Color('#ffbe63'),
        emissiveIntensity: 1.9,
        roughness: 0.2,
      }),
    );
    this.beaconMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#ff3b30',
        emissive: new THREE.Color('#ff2218'),
        emissiveIntensity: 2.8,
        roughness: 0.2,
      }),
    );
    this.pylonFloodMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#fff2d8',
        emissive: new THREE.Color('#ffb357'),
        emissiveIntensity: 0.85,
        roughness: 0.28,
      }),
    );
    this.tmdGlowMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 1.85,
        roughness: 0.24,
        metalness: 0.65,
      }),
    );

    // 3. Atmospheric Sky Dome (Custom Shader #1 — pinpoint night stars!)
    this.skyMat = reg.track(createAtmosphericSkyMaterial(0.56));
    const skyDome = new THREE.Mesh(reg.track(new THREE.SphereGeometry(540, 32, 20)), this.skyMat);
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);

    // 4. Deep Nordic Fjord Water — ONLY 2 precise pylon reflection columns aligned to x = +-46!
    this.waterMat = reg.track(
      createWaterFresnelMaterial({
        waveScale: 0.26,
        waveSpeed: 1.05,
        shorelineZ: -118,
        shorelineWidth: 5.5,
        reflectors: [
          { x: -HALF_SPAN, z: 0, width: 2.1, heightWeight: 1.55, colorHex: '#ffb563' },
          { x: HALF_SPAN, z: 0, width: 2.1, heightWeight: 1.55, colorHex: '#ffb563' },
        ],
      }),
    );
    const waterGeo = reg.track(new THREE.PlaneGeometry(920, 720, 96, 64));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    waterMesh.position.y = 0;
    this.scene.add(waterMesh);

    // 5. Displaced Nordic Granite Headland Cliffs, Fjord Horizon Peaks & Conifer Forest
    this.buildFjordTerrainAndCliffs(terrainMat, concreteMat, terrainPbr.heightData, reg);

    // 6. Twin Sculpted Diamond/A-Frame Concrete Pylons w/ Chamfered Cutwater Marine Caissons
    this.buildDiamondPylon(-HALF_SPAN, 'pylon-north', 'North Diamond Pylon', concreteMat, titaniumMat, reg);
    this.buildDiamondPylon(HALF_SPAN, 'pylon-south', 'South Diamond Pylon', concreteMat, titaniumMat, reg);

    // 7. Instanced Continuous Von Mises Stress Deck (Custom Shader #3) + Approach Viaducts + Lamps
    this.deckStressMat = reg.track(createBridgeStressMaterial());
    const deckBundle = this.buildInstancedDeckAndViaducts(concreteMat, titaniumMat, asphaltMat, reg);
    this.deckBoxInst = deckBundle.deckBoxInst;
    this.deckRoadInst = deckBundle.deckRoadInst;
    this.deckBarrierInst = deckBundle.deckBarrierInst;
    this.lampPoleInst = deckBundle.lampPoleInst;
    this.lampArmInst = deckBundle.lampArmInst;
    this.lampHeadInst = deckBundle.lampHeadInst;
    this.deckHitInst = deckBundle.deckHitInst;

    // 8. Interactive 3D Box-Girder Section Cutaway Chamber (Custom Shader #4) + TMD + CFRP
    this.cutawayMat = reg.track(
      createSectionCutawayMaterial({
        baseColorHex: '#5a6d85',
        pocheColorHex: '#1f2937',
        rimColorHex: '#e6b252',
        rimWidth: 0.28,
        cutHeight: 1000,
        cutEnabled: false,
      }),
    );
    this.cutawayOuterShell = this.buildBoxGirderCutawayChamber(carbonMat, reg);

    // 9. Instanced Dual-Plane 24 Harp Stay Cables (C1-C24) + Sleek Collars + Backstays
    const stayBundle = this.buildInstancedStayCableSystem(titaniumMat, reg);
    this.stayCableInst = stayBundle.stayCableInst;
    this.collarInst = stayBundle.collarInst;
    this.snappedStubInst = stayBundle.snappedStubInst;
    this.cableHitInst = stayBundle.cableHitInst;

    // 10. Sleek Aerodynamic Vortex-Shedding CFD Wind Ribbons (Custom Shader #5)
    this.windRibbonMat = reg.track(
      createVolumetricFieldMaterial({
        mode: 'streamline-ribbon',
        primaryColorHex: '#38bdf8',
        accentColorHex: '#7dd3fc',
        opacity: 0.44,
        additive: true,
      }),
    );
    this.buildWindStreamlineRibbons(reg);

    // 11. Animated Instanced Traffic Convoy + 120t Super-Heavy Convoy + Oblique-Heading Cargo Ship
    const traffic = this.buildTrafficConvoy(reg);
    this.truckCabInst = traffic.truckCabInst;
    this.truckTrailerInst = traffic.truckTrailerInst;
    this.carBodyInst = traffic.carBodyInst;
    this.buildSuperHeavyConvoyMarker(bronzeMat, reg);
    this.buildCargoShipAndPatrolBoat(titaniumMat, reg);

    // 12. OrbitControls + Raycast Input Binding
    this.controls = new OrbitControls(this.camera, this.runtime.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enableZoom = false;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 7.0;
    this.controls.maxDistance = 195.0;
    this.controls.target.set(...CAMERA_PRESETS[initialState.cameraPreset].target);
    this.controls.update();

    this.attachPointerListeners();
    this.applyAtmosphereAndLighting(0);
    this.syncFeaUniforms();
    this.updateDynamicStayCables(0);

    this.calloutAnchors.push(
      { id: 'pylon-north', worldPos: [-HALF_SPAN, 42, 0], title: 'North Pylon (P-N)', subtitle: 'Reinforced C60 Concrete' },
      { id: 'pylon-south', worldPos: [HALF_SPAN, 42, 0], title: 'South Pylon (P-S)', subtitle: 'Reinforced C60 Concrete' },
      { id: 'tmd-chamber', worldPos: [0, DECK_Y + 0.5, 0], title: 'Den Hartog Dual-Cell TMD', subtitle: 'Midspan Counter-Phase Damper' },
      { id: 'bearing-north', worldPos: [-HALF_SPAN, DECK_Y - 1.6, 0], title: 'Seismic LRB Bearing (North)', subtitle: 'Eurocode 8 Isolation Unit' },
    );

    this.runtime.start((dt, elapsedSec) => {
      this.onFrame(dt, elapsedSec);
    });
  }

  // -------------------------------------------------------------------------
  // Environment: Nordic Granite Headlands, Distant Fjord Ridges & Conifers
  // -------------------------------------------------------------------------

  private buildFjordTerrainAndCliffs(
    terrainMat: THREE.MeshStandardMaterial,
    concreteMat: THREE.MeshStandardMaterial,
    heightData: Float32Array | undefined,
    reg: DisposableRegistry,
  ): void {
    const sampleH = (u: number, v: number): number => {
      if (!heightData) return 0.5;
      const sz = Math.round(Math.sqrt(heightData.length));
      const ix = ((Math.floor(u * sz) % sz) + sz) % sz;
      const iy = ((Math.floor(v * sz) % sz) + sz) % sz;
      return heightData[iy * sz + ix];
    };

    const abutmentGeo = reg.track(new THREE.BoxGeometry(12, 16, 11));
    const anchorBlockGeo = reg.track(new THREE.BoxGeometry(7.5, 8.0, 9.2));
    const abutmentInst = new THREE.InstancedMesh(abutmentGeo, concreteMat, 2);
    const anchorInst = new THREE.InstancedMesh(anchorBlockGeo, concreteMat, 2);
    abutmentInst.castShadow = true;
    abutmentInst.receiveShadow = true;
    anchorInst.castShadow = true;
    const dummy = new THREE.Object3D();

    const buildHeadland = (side: -1 | 1, idx: number): void => {
      const geo = reg.track(new THREE.PlaneGeometry(170, 260, 40, 40));
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const wx = side * 138 + lx;
        const shoreFactor = Math.max(0, (side * wx - 54) / 68);
        const hNoise = sampleH((lx + 85) / 170, (lz + 130) / 260);
        const ridge = Math.pow(Math.min(1.3, shoreFactor), 0.78) * (26 + hNoise * 38);
        const coastPromontory = Math.exp(-Math.pow(lz / 95, 2)) * 12 * Math.min(1, shoreFactor * 1.5);
        const roadCorridor = Math.exp(-Math.pow(lz / 5.4, 2)) * Math.min(1, shoreFactor * 2.2);
        let y = -8.5 + ridge + coastPromontory;
        if (side * wx > 64 && roadCorridor > 0.1) {
          y = y * (1 - roadCorridor * 0.82) + (DECK_Y - 0.9) * (roadCorridor * 0.82);
        }
        pos.setY(i, y);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, terrainMat);
      mesh.position.set(side * 138, 0, 0);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.scene.add(mesh);

      dummy.position.set(side * (HALF_SPAN + APPROACH_SPAN - 1), DECK_Y - 7.5, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      abutmentInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(side * 75, DECK_Y - 3.6, 0);
      dummy.updateMatrix();
      anchorInst.setMatrixAt(idx, dummy.matrix);
    };

    buildHeadland(-1, 0);
    buildHeadland(1, 1);
    abutmentInst.instanceMatrix.needsUpdate = true;
    anchorInst.instanceMatrix.needsUpdate = true;
    this.scene.add(abutmentInst, anchorInst);

    const buildMountainRange = (centerZ: number, width: number, peakH: number, seedShift: number): void => {
      const geo = reg.track(new THREE.PlaneGeometry(width, 130, 52, 20));
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const u = (lx + width * 0.5) / width;
        const v = (lz + 65) / 130;
        const h1 = sampleH(u * 2.1 + seedShift, v * 1.4);
        const fjordNotch = 1.0 - 0.6 * Math.exp(-Math.pow((lx + 10) / 72, 2));
        const envelopeZ = Math.sin(Math.max(0, Math.min(1, v)) * Math.PI);
        const y = -6.0 + envelopeZ * fjordNotch * (18.0 + h1 * peakH);
        pos.setY(i, y);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, terrainMat);
      mesh.position.set(0, 0, centerZ);
      this.scene.add(mesh);
    };

    buildMountainRange(-210, 680, 76, 0.13);
    buildMountainRange(245, 640, 56, 0.57);

    const lhBase = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.95, 1.45, 7.2, 12)), concreteMat);
    lhBase.position.set(-72, 18.5, 22);
    lhBase.castShadow = true;
    const lhLantern = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 12)), this.lampGlowMat);
    lhLantern.position.set(-72, 22.8, 22);
    this.scene.add(lhBase, lhLantern);

    // Instanced Multi-Tier Sculpted Nordic Conifer Pines
    const treeCount = 140;
    const trunkGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.24, 2.2, 6));
    const lowerFoliageGeo = reg.track(new THREE.ConeGeometry(1.35, 3.4, 7));
    const upperFoliageGeo = reg.track(new THREE.ConeGeometry(0.95, 2.8, 7));
    const trunkMat = reg.track(new THREE.MeshStandardMaterial({ color: '#3b2b20', roughness: 0.92 }));
    const foliageMat = reg.track(new THREE.MeshStandardMaterial({ color: '#1b3828', roughness: 0.88, metalness: 0.02 }));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const lowerInst = new THREE.InstancedMesh(lowerFoliageGeo, foliageMat, treeCount);
    const upperInst = new THREE.InstancedMesh(upperFoliageGeo, foliageMat, treeCount);
    lowerInst.castShadow = true;
    upperInst.castShadow = true;

    for (let i = 0; i < treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r1 = ((i * 73 + 19) % 100) / 100;
      const r2 = ((i * 137 + 43) % 100) / 100;
      const r3 = ((i * 53 + 11) % 100) / 100;
      const wx = side * (66 + r1 * 88);
      let wz = (r2 - 0.5) * 185;
      if (Math.abs(wz) < 12) wz = wz >= 0 ? wz + 14 : wz - 14;
      const shoreFactor = Math.max(0, (side * wx - 54) / 68);
      const estY = Math.max(8, -5.5 + Math.pow(Math.min(1.25, shoreFactor), 0.78) * 35 + Math.exp(-Math.pow(wz / 95, 2)) * 9);
      const scale = 0.8 + r3 * 1.05;

      dummy.position.set(wx, estY + 1.0 * scale, wz);
      dummy.rotation.set(0, r2 * Math.PI * 2, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wx, estY + 2.8 * scale, wz);
      dummy.updateMatrix();
      lowerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wx, estY + 4.7 * scale, wz);
      dummy.updateMatrix();
      upperInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    lowerInst.instanceMatrix.needsUpdate = true;
    upperInst.instanceMatrix.needsUpdate = true;
    this.scene.add(trunkInst, lowerInst, upperInst);
  }

  // -------------------------------------------------------------------------
  // Sculpted Diamond / A-Frame Pylons + Chamfered Cutwater Marine Caissons & Foam
  // -------------------------------------------------------------------------

  private buildDiamondPylon(
    xPos: number,
    id: string,
    label: string,
    concreteMat: THREE.MeshStandardMaterial,
    titaniumMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): void {
    const group = new THREE.Group();
    group.position.set(xPos, 0, 0);

    // 3-Tier Chamfered Hexagonal Ice-Breaker Cutwater Marine Caisson (pointed along +-Z fjord current!)
    const makeCutwaterShape = (rx: number, rz: number, noseZ: number): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(0, noseZ); // Front pointed marine ice-breaker prow facing camera/current
      s.lineTo(rx, rz);
      s.lineTo(rx, -rz);
      s.lineTo(0, -noseZ); // Rear pointed cutwater stern
      s.lineTo(-rx, -rz);
      s.lineTo(-rx, rz);
      s.closePath();
      return s;
    };

    // Submerged wet-granite plinth tier
    const wetGraniteMat = reg.track(
      new THREE.MeshStandardMaterial({ color: '#27323f', roughness: 0.42, metalness: 0.12 }),
    );
    const lowerCaissonGeo = reg.track(
      new THREE.ExtrudeGeometry(makeCutwaterShape(4.6, 5.2, 9.6), {
        depth: 3.4,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.28,
        bevelThickness: 0.24,
      }),
    );
    lowerCaissonGeo.rotateX(-Math.PI / 2);
    const lowerCaisson = new THREE.Mesh(lowerCaissonGeo, wetGraniteMat);
    lowerCaisson.position.y = -2.2;
    lowerCaisson.castShadow = true;
    lowerCaisson.receiveShadow = true;
    group.add(lowerCaisson);

    // Upper stepped beveled concrete cap pier
    const upperCaissonGeo = reg.track(
      new THREE.ExtrudeGeometry(makeCutwaterShape(3.8, 4.5, 8.2), {
        depth: 2.3,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.22,
        bevelThickness: 0.22,
      }),
    );
    upperCaissonGeo.rotateX(-Math.PI / 2);
    const upperCaisson = new THREE.Mesh(upperCaissonGeo, concreteMat);
    upperCaisson.position.y = 1.1;
    upperCaisson.castShadow = true;
    upperCaisson.receiveShadow = true;
    group.add(upperCaisson);

    // Subtle waterline tidal foam collar hugging the marine cutwater perimeter
    const foamMat = reg.track(
      new THREE.MeshBasicMaterial({
        color: '#dbe9f6',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const foamShape = makeCutwaterShape(5.5, 6.0, 10.9);
    const foamHole = makeCutwaterShape(4.4, 5.0, 9.2);
    foamShape.holes.push(foamHole);
    const foamGeo = reg.track(new THREE.ShapeGeometry(foamShape));
    foamGeo.rotateX(-Math.PI / 2);
    const foamRing = new THREE.Mesh(foamGeo, foamMat);
    foamRing.position.y = 0.12;
    group.add(foamRing);

    // 4 Inclined diamond concrete legs instanced into 1 InstancedMesh
    const unitLegGeo = reg.track(new THREE.CylinderGeometry(0.45, 0.58, 1.0, 4));
    unitLegGeo.rotateY(Math.PI / 4);
    const legsInst = new THREE.InstancedMesh(unitLegGeo, concreteMat, 4);
    legsInst.castShadow = true;
    legsInst.receiveShadow = true;
    const legSpecs: readonly [THREE.Vector3, THREE.Vector3, number][] = [
      [new THREE.Vector3(0, 3.1, -5.0), new THREE.Vector3(0, DECK_Y + 0.5, -4.3), 3.0],
      [new THREE.Vector3(0, 3.1, 5.0), new THREE.Vector3(0, DECK_Y + 0.5, 4.3), 3.0],
      [new THREE.Vector3(0, DECK_Y + 0.5, -4.3), new THREE.Vector3(0, PYLON_NECK_Y, -0.85), 2.5],
      [new THREE.Vector3(0, DECK_Y + 0.5, 4.3), new THREE.Vector3(0, PYLON_NECK_Y, 0.85), 2.5],
    ];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < legSpecs.length; i++) {
      const [p0, p1, w] = legSpecs[i];
      const dir = new THREE.Vector3().subVectors(p1, p0);
      dummy.position.copy(p0).addScaledVector(dir, 0.5);
      dummy.quaternion.setFromUnitVectors(UP_AXIS, dir.clone().normalize());
      dummy.scale.set(w * 1.25, dir.length(), w);
      dummy.updateMatrix();
      legsInst.setMatrixAt(i, dummy.matrix);
    }
    legsInst.instanceMatrix.needsUpdate = true;
    group.add(legsInst);

    // Upper needle mast + 2 cross-beams instanced into 1 InstancedMesh
    const unitBoxGeo = reg.track(new THREE.BoxGeometry(1, 1, 1));
    const concreteParts = new THREE.InstancedMesh(unitBoxGeo, concreteMat, 3);
    concreteParts.castShadow = true;
    concreteParts.receiveShadow = true;
    const mastH = PYLON_TOP_Y - PYLON_NECK_Y;
    const partsSpec: readonly [[number, number, number], [number, number, number]][] = [
      [[0, PYLON_NECK_Y + mastH * 0.5, 0], [2.8, mastH, 2.5]],
      [[0, DECK_Y - 1.5, 0], [2.9, 1.85, 9.8]],
      [[0, 29.5, 0], [2.0, 1.45, 5.4]],
    ];
    for (let i = 0; i < partsSpec.length; i++) {
      dummy.position.set(...partsSpec[i][0]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(...partsSpec[i][1]);
      dummy.updateMatrix();
      concreteParts.setMatrixAt(i, dummy.matrix);
    }
    concreteParts.instanceMatrix.needsUpdate = true;
    group.add(concreteParts);

    // Titanium anchorage crown cladding
    const headHousing = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.05, mastH * 0.82, 2.75)), titaniumMat);
    headHousing.position.set(0, PYLON_NECK_Y + mastH * 0.52, 0);
    headHousing.castShadow = true;
    group.add(headHousing);

    // Lead-Rubber Seismic Bearings
    const bearingInst = new THREE.InstancedMesh(reg.track(new THREE.CylinderGeometry(0.65, 0.72, 0.76, 12)), titaniumMat, 2);
    for (let i = 0; i < 2; i++) {
      dummy.position.set(0, DECK_Y - 0.55, (i === 0 ? -1 : 1) * 2.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bearingInst.setMatrixAt(i, dummy.matrix);
    }
    bearingInst.instanceMatrix.needsUpdate = true;
    bearingInst.userData.pickElement = {
      id: xPos < 0 ? 'bearing-north' : 'bearing-south',
      kind: 'bearing',
      label: xPos < 0 ? 'Seismic LRB Bearing (North)' : 'Seismic LRB Bearing (South)',
      worldPos: [xPos, DECK_Y - 0.55, 0],
    } satisfies PickedBridgeElement;
    group.add(bearingInst);
    this.pickTargets.push(bearingInst);

    const floodStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.15, 0.55, 2.9)), this.pylonFloodMat);
    floodStrip.position.set(0, PYLON_NECK_Y + 0.35, 0);
    group.add(floodStrip);

    const beacon = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.45, 10, 8)), this.beaconMat);
    beacon.position.set(0, PYLON_TOP_Y + 1.1, 0);
    group.add(beacon);

    const pickMat = reg.track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    const pickHull = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.4, PYLON_TOP_Y, 10.4)), pickMat);
    pickHull.position.set(0, PYLON_TOP_Y * 0.5, 0);
    pickHull.userData.pickElement = {
      id,
      kind: 'pylon',
      label,
      worldPos: [xPos, 38, 0],
    } satisfies PickedBridgeElement;
    group.add(pickHull);
    this.pickTargets.push(pickHull);

    this.scene.add(group);
  }

  // -------------------------------------------------------------------------
  // Instanced Aerodynamic Box-Girder Deck, Approach Viaducts & Streetlamps
  // -------------------------------------------------------------------------

  private buildInstancedDeckAndViaducts(
    concreteMat: THREE.MeshStandardMaterial,
    titaniumMat: THREE.MeshStandardMaterial,
    asphaltMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): {
    deckBoxInst: THREE.InstancedMesh;
    deckRoadInst: THREE.InstancedMesh;
    deckBarrierInst: THREE.InstancedMesh;
    lampPoleInst: THREE.InstancedMesh;
    lampArmInst: THREE.InstancedMesh;
    lampHeadInst: THREE.InstancedMesh;
    deckHitInst: THREE.InstancedMesh;
  } {
    const segLen = WORLD_SPAN / SEG_COUNT_VISUAL;
    const aeroSegGeo = reg.track(createAeroBoxDeckGeometry(segLen * 1.015, DECK_WIDTH, DECK_DEPTH));
    const roadTopGeo = reg.track(new THREE.PlaneGeometry(segLen * 1.01, DECK_WIDTH * 0.78));
    roadTopGeo.rotateX(-Math.PI / 2);

    const barrierGeo = reg.track(new THREE.BoxGeometry(segLen * 1.01, 0.34, 0.14));
    const hitMat = reg.track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    const hitGeo = reg.track(new THREE.BoxGeometry(segLen, 1.8, DECK_WIDTH + 0.6));

    const lampCount = SEG_COUNT_VISUAL / 2;
    const lampPoleGeo = reg.track(new THREE.CylinderGeometry(0.055, 0.085, 3.2, 6));
    const lampArmGeo = reg.track(new THREE.BoxGeometry(0.09, 0.09, 1.35));
    const lampHeadGeo = reg.track(new THREE.BoxGeometry(0.32, 0.12, 0.44));

    const deckBoxInst = new THREE.InstancedMesh(aeroSegGeo, this.deckStressMat, SEG_COUNT_VISUAL);
    deckBoxInst.castShadow = true;
    deckBoxInst.receiveShadow = true;

    const deckRoadInst = new THREE.InstancedMesh(roadTopGeo, asphaltMat, SEG_COUNT_VISUAL);
    deckRoadInst.receiveShadow = true;

    const deckBarrierInst = new THREE.InstancedMesh(barrierGeo, titaniumMat, SEG_COUNT_VISUAL * 2);
    const lampPoleInst = new THREE.InstancedMesh(lampPoleGeo, titaniumMat, lampCount);
    const lampArmInst = new THREE.InstancedMesh(lampArmGeo, titaniumMat, lampCount);
    const lampHeadInst = new THREE.InstancedMesh(lampHeadGeo, this.lampGlowMat, lampCount * 2);

    const deckHitInst = new THREE.InstancedMesh(hitGeo, hitMat, SEG_COUNT_VISUAL);
    deckHitInst.userData.pickKind = 'deck-instanced';
    this.pickTargets.push(deckHitInst);

    this.scene.add(deckBoxInst, deckRoadInst, deckBarrierInst, lampPoleInst, lampArmInst, lampHeadInst, deckHitInst);

    const approachBoxGeo = reg.track(createAeroBoxDeckGeometry(APPROACH_SPAN, DECK_WIDTH, DECK_DEPTH));
    const approachRoadGeo = reg.track(new THREE.PlaneGeometry(APPROACH_SPAN, DECK_WIDTH * 0.78));
    approachRoadGeo.rotateX(-Math.PI / 2);
    const approachPierGeo = reg.track(new THREE.CylinderGeometry(1.15, 1.55, DECK_Y + 3, 10));

    const appBoxInst = new THREE.InstancedMesh(approachBoxGeo, concreteMat, 2);
    const appRoadInst = new THREE.InstancedMesh(approachRoadGeo, asphaltMat, 2);
    const appPierInst = new THREE.InstancedMesh(approachPierGeo, concreteMat, 2);
    appBoxInst.castShadow = true;
    appBoxInst.receiveShadow = true;
    appRoadInst.receiveShadow = true;
    appPierInst.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const cx = side * (HALF_SPAN + APPROACH_SPAN * 0.5);
      dummy.position.set(cx, DECK_Y, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      appBoxInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx, DECK_Y + DECK_DEPTH * 0.5 + 0.055, 0);
      dummy.updateMatrix();
      appRoadInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(side * 68, DECK_Y * 0.5 - 1.8, 0);
      dummy.updateMatrix();
      appPierInst.setMatrixAt(i, dummy.matrix);
    }
    appBoxInst.instanceMatrix.needsUpdate = true;
    appRoadInst.instanceMatrix.needsUpdate = true;
    appPierInst.instanceMatrix.needsUpdate = true;
    this.scene.add(appBoxInst, appRoadInst, appPierInst);

    return {
      deckBoxInst,
      deckRoadInst,
      deckBarrierInst,
      lampPoleInst,
      lampArmInst,
      lampHeadInst,
      deckHitInst,
    };
  }

  // -------------------------------------------------------------------------
  // Interactive 3D Box-Girder Section Cutaway Chamber (Zero PointLight overhead!)
  // -------------------------------------------------------------------------

  private buildBoxGirderCutawayChamber(
    carbonMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): THREE.Mesh {
    this.cutawayGroup.position.set(0, DECK_Y, 0);

    const outerGeo = reg.track(createAeroBoxDeckGeometry(18.4, DECK_WIDTH * 1.01, DECK_DEPTH * 1.01));
    const outerShell = new THREE.Mesh(outerGeo, this.cutawayMat);
    outerShell.visible = false;
    this.cutawayGroup.add(outerShell);

    const diaphragmShape = new THREE.Shape();
    diaphragmShape.moveTo(-2.22, 0.04);
    diaphragmShape.lineTo(-1.76, 0.52);
    diaphragmShape.lineTo(1.76, 0.52);
    diaphragmShape.lineTo(2.22, 0.04);
    diaphragmShape.lineTo(1.48, -0.52);
    diaphragmShape.lineTo(-1.48, -0.52);
    diaphragmShape.closePath();

    const holePath = new THREE.Path();
    holePath.absarc(0, 0, 0.25, 0, Math.PI * 2, true);
    diaphragmShape.holes.push(holePath);

    const diaphragmGeo = reg.track(
      new THREE.ExtrudeGeometry(diaphragmShape, { depth: 0.16, bevelEnabled: false }),
    );
    diaphragmGeo.rotateY(Math.PI / 2);

    const diaphragmInst = new THREE.InstancedMesh(diaphragmGeo, this.cutawayDiaphragmMat, 7);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 7; i++) {
      dummy.position.set(-7.5 + i * 2.5, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      diaphragmInst.setMatrixAt(i, dummy.matrix);
    }
    diaphragmInst.instanceMatrix.needsUpdate = true;
    this.cutawayGroup.add(diaphragmInst);

    // 6 Tensioned Longitudinal Post-Tensioning Steel Tendon Ducts
    const tendonGeo = reg.track(new THREE.CylinderGeometry(0.068, 0.068, 17.6, 8));
    tendonGeo.rotateZ(Math.PI / 2);
    const tendonInst = new THREE.InstancedMesh(tendonGeo, this.cutawayTendonMat, 6);
    const tendonOffsets: readonly [number, number][] = [
      [0.36, -1.2],
      [0.36, 1.2],
      [-0.38, -0.95],
      [-0.38, 0.95],
      [0.05, -1.8],
      [0.05, 1.8],
    ];
    for (let i = 0; i < tendonOffsets.length; i++) {
      dummy.position.set(0, tendonOffsets[i][0], tendonOffsets[i][1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tendonInst.setMatrixAt(i, dummy.matrix);
    }
    tendonInst.instanceMatrix.needsUpdate = true;
    this.cutawayGroup.add(tendonInst);

    // Bright interior inspection LED work-light bar
    const stripGeo = reg.track(new THREE.BoxGeometry(16.6, 0.06, 0.16));
    const stripMesh = new THREE.Mesh(stripGeo, this.lampGlowMat);
    stripMesh.position.set(0, 0.48, 0);
    this.cutawayGroup.add(stripMesh);

    // Den Hartog Dual-Cell Tuned Mass Damper (TMD) Pendulum Assembly
    const massBlock = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.4, 0.54, 1.45)), this.cutawayTendonMat);
    this.tmdPendulumGroup.add(massBlock);

    const pistonGeo = reg.track(new THREE.CylinderGeometry(0.1, 0.1, 1.35, 8));
    pistonGeo.rotateX(Math.PI / 2);
    const pistonInst = new THREE.InstancedMesh(pistonGeo, this.tmdGlowMat, 2);
    for (let i = 0; i < 2; i++) {
      dummy.position.set(i === 0 ? -1.15 : 1.15, 0.04, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pistonInst.setMatrixAt(i, dummy.matrix);
    }
    pistonInst.instanceMatrix.needsUpdate = true;
    this.tmdPendulumGroup.add(pistonInst);

    const tmdHit = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(5.4, 1.3, 3.4)),
      reg.track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })),
    );
    tmdHit.userData.pickElement = {
      id: 'tmd-chamber',
      kind: 'tmd',
      label: 'Den Hartog Tuned Mass Damper (TMD)',
      worldPos: [0, DECK_Y + 0.3, 0],
    } satisfies PickedBridgeElement;
    this.tmdPendulumGroup.add(tmdHit);
    this.pickTargets.push(tmdHit);

    this.tmdPendulumGroup.position.set(0, -0.02, 0);
    this.cutawayGroup.add(this.tmdPendulumGroup);

    const cfrpPlate = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(WORLD_SPAN * 0.94, 0.14, DECK_WIDTH * 0.56)),
      carbonMat,
    );
    cfrpPlate.position.set(0, -DECK_DEPTH * 0.5 - 0.07, 0);
    this.cfrpLaminateGroup.add(cfrpPlate);
    this.cfrpLaminateGroup.visible = false;
    this.cutawayGroup.add(this.cfrpLaminateGroup);

    this.scene.add(this.cutawayGroup);
    return outerShell;
  }

  // -------------------------------------------------------------------------
  // Instanced Dual-Plane 24 Harp Stay Cables + Slim Machined Collars + Backstays
  // -------------------------------------------------------------------------

  private buildInstancedStayCableSystem(
    titaniumMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): {
    stayCableInst: THREE.InstancedMesh;
    collarInst: THREE.InstancedMesh;
    snappedStubInst: THREE.InstancedMesh;
    cableHitInst: THREE.InstancedMesh;
  } {
    const unitCylGeo = reg.track(new THREE.CylinderGeometry(0.082, 0.082, 1.0, 6));
    const hitCylGeo = reg.track(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 6));
    const hitMat = reg.track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));

    const stayMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.28,
        metalness: 0.84,
      }),
    );
    const snappedMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: new THREE.Color('#dc2626'),
        emissiveIntensity: 1.25,
        roughness: 0.32,
        metalness: 0.5,
      }),
    );

    const stayCableInst = new THREE.InstancedMesh(unitCylGeo, stayMat, STAY_COUNT * 2);
    const snappedStubInst = new THREE.InstancedMesh(unitCylGeo, snappedMat, 12);
    const cableHitInst = new THREE.InstancedMesh(hitCylGeo, hitMat, STAY_COUNT);
    cableHitInst.userData.pickKind = 'cable-instanced';
    this.pickTargets.push(cableHitInst);

    // Slim machined anchorage collars (hidden automatically inside open cutaway bay!)
    const collarGeo = reg.track(new THREE.CylinderGeometry(0.11, 0.14, 0.54, 8));
    const collarInst = new THREE.InstancedMesh(collarGeo, titaniumMat, STAY_COUNT * 2);

    for (let k = 1; k <= STAY_COUNT; k++) {
      const uk = getStayCableSpanRatio(k);
      const anchorX = -HALF_SPAN + uk * WORLD_SPAN;
      const isNorth = k <= 12;
      const pylonX = isNorth ? -HALF_SPAN : HALF_SPAN;
      const distNorm = (isNorth ? uk : 1.0 - uk) / 0.48;
      const pylonAnchorY = PYLON_NECK_Y + 0.8 + distNorm * (PYLON_TOP_Y - PYLON_NECK_Y - 1.8);

      this.stayMeta.push({ index: k, anchorX, pylonX, pylonAnchorY });

      this.calloutAnchors.push({
        id: `cable-${k}`,
        worldPos: [(anchorX + pylonX) * 0.5, (DECK_Y + pylonAnchorY) * 0.5, 2.5],
        title: `Stay Cable C${k}`,
        subtitle: `${isNorth ? 'North' : 'South'} Harp · x=${Math.round(uk * 1400)}m`,
      });
    }

    this.scene.add(stayCableInst, collarInst, snappedStubInst, cableHitInst);

    // Backstay cable fans anchoring each pylon crown to headland rock blocks
    const backstayGeo = reg.track(new THREE.CylinderGeometry(0.095, 0.095, 1.0, 6));
    const backstayMat = reg.track(new THREE.MeshStandardMaterial({ color: '#c4d1e0', roughness: 0.3, metalness: 0.85 }));
    const backstayInst = new THREE.InstancedMesh(backstayGeo, backstayMat, 24);
    const dummy = new THREE.Object3D();
    let bIdx = 0;
    for (const side of [-1, 1]) {
      const px = side * HALF_SPAN;
      for (let j = 0; j < 6; j++) {
        const f = j / 5;
        const ax = side * (HALF_SPAN + 10 + f * 22);
        const py = PYLON_NECK_Y + 1.5 + f * (PYLON_TOP_Y - PYLON_NECK_Y - 2.6);
        for (const zSign of [-1, 1]) {
          const p0 = new THREE.Vector3(ax, DECK_Y + 0.2, zSign * (DECK_WIDTH * 0.45));
          const p1 = new THREE.Vector3(px, py, zSign * 1.08);
          const dir = new THREE.Vector3().subVectors(p1, p0);
          dummy.position.copy(p0).addScaledVector(dir, 0.5);
          dummy.quaternion.setFromUnitVectors(UP_AXIS, dir.clone().normalize());
          dummy.scale.set(1, dir.length(), 1);
          dummy.updateMatrix();
          backstayInst.setMatrixAt(bIdx++, dummy.matrix);
        }
      }
    }
    backstayInst.instanceMatrix.needsUpdate = true;
    this.scene.add(backstayInst);

    return { stayCableInst, collarInst, snappedStubInst, cableHitInst };
  }

  private buildWindStreamlineRibbons(reg: DisposableRegistry): void {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const z = -14 + t * 28;
      const wake = Math.max(0, (z - 3.0) / 11);
      const y = 1.15 + Math.sin(t * Math.PI * 3.0) * 0.85 * wake;
      pts.push(new THREE.Vector3(0, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = reg.track(new THREE.TubeGeometry(curve, 24, 0.08, 5, false));
    const ribbonInst = new THREE.InstancedMesh(tubeGeo, this.windRibbonMat, 7);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 7; i++) {
      dummy.position.set(-33 + i * 11, DECK_Y + (i % 2 === 0 ? 0.3 : -0.6), 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribbonInst.setMatrixAt(i, dummy.matrix);
    }
    ribbonInst.instanceMatrix.needsUpdate = true;
    this.windRibbonGroup.add(ribbonInst);
    this.scene.add(this.windRibbonGroup);
  }

  private buildTrafficConvoy(reg: DisposableRegistry): {
    truckCabInst: THREE.InstancedMesh;
    truckTrailerInst: THREE.InstancedMesh;
    carBodyInst: THREE.InstancedMesh;
  } {
    const truckCount = 16;
    const carCount = 24;

    const cabMat = reg.track(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.45 }));
    const trailerMat = reg.track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.25 }));
    const carMat = reg.track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.65 }));

    const truckCabInst = new THREE.InstancedMesh(reg.track(new THREE.BoxGeometry(0.75, 0.62, 0.56)), cabMat, truckCount);
    const truckTrailerInst = new THREE.InstancedMesh(reg.track(new THREE.BoxGeometry(2.15, 0.72, 0.6)), trailerMat, truckCount);
    const carBodyInst = new THREE.InstancedMesh(reg.track(new THREE.BoxGeometry(0.95, 0.32, 0.48)), carMat, carCount);

    truckCabInst.castShadow = true;
    truckTrailerInst.castShadow = true;

    const carPalette = [
      new THREE.Color('#cbd5e1'),
      new THREE.Color('#1e293b'),
      new THREE.Color('#0284c7'),
      new THREE.Color('#b91c1c'),
      new THREE.Color('#d4d4d8'),
    ];
    for (let i = 0; i < carCount; i++) {
      carBodyInst.setColorAt(i, carPalette[i % carPalette.length]);
    }
    if (carBodyInst.instanceColor) carBodyInst.instanceColor.needsUpdate = true;

    for (let i = 0; i < truckCount; i++) {
      const lane = i % 2 === 0 ? 0 : 3;
      this.vehicles.push({
        lane,
        x: -75 + (i / truckCount) * 150,
        speed: lane < 2 ? 4.8 + (i % 3) * 0.5 : -(4.6 + (i % 3) * 0.5),
        isTruck: true,
      });
    }
    for (let i = 0; i < carCount; i++) {
      const lane = i % 2 === 0 ? 1 : 2;
      this.vehicles.push({
        lane,
        x: -78 + (i / carCount) * 156,
        speed: lane < 2 ? 8.2 + (i % 4) * 0.7 : -(7.9 + (i % 4) * 0.7),
        isTruck: false,
      });
    }

    this.scene.add(truckCabInst, truckTrailerInst, carBodyInst);
    return { truckCabInst, truckTrailerInst, carBodyInst };
  }

  private buildSuperHeavyConvoyMarker(
    bronzeMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): void {
    const flatbed = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.6, 0.4, 1.0)), bronzeMat);
    flatbed.position.y = 0.25;
    const payload = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.46, 0.46, 3.0, 12)), bronzeMat);
    payload.rotation.z = Math.PI / 2;
    payload.position.y = 0.9;
    const beacon = new THREE.Mesh(reg.track(new THREE.ConeGeometry(0.65, 1.6, 8)), this.beaconMat);
    beacon.rotation.x = Math.PI;
    beacon.position.y = 2.8;
    this.heavyPointConvoyGroup.add(flatbed, payload, beacon);
    this.heavyPointConvoyGroup.visible = false;
    this.scene.add(this.heavyPointConvoyGroup);
  }

  private buildCargoShipAndPatrolBoat(
    titaniumMat: THREE.MeshStandardMaterial,
    reg: DisposableRegistry,
  ): void {
    // Sculpted Pointed-Bow Nordic Fjord Container Freighter (sailing at oblique 42 deg 3/4 hero angle!)
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, 12.2); // Crisp pointed bow
    hullShape.quadraticCurveTo(3.0, 7.6, 3.1, 2.4);
    hullShape.lineTo(3.0, -10.2);
    hullShape.lineTo(-3.0, -10.2);
    hullShape.lineTo(-3.1, 2.4);
    hullShape.quadraticCurveTo(-3.0, 7.6, 0, 12.2);

    const hullGeo = reg.track(
      new THREE.ExtrudeGeometry(hullShape, { depth: 2.8, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.16, bevelThickness: 0.16 }),
    );
    hullGeo.rotateX(-Math.PI / 2);
    const hullMat = reg.track(new THREE.MeshStandardMaterial({ color: '#1b2738', roughness: 0.42, metalness: 0.52 }));
    const waterlineMat = reg.track(new THREE.MeshStandardMaterial({ color: '#a32222', roughness: 0.52, metalness: 0.24 }));
    const whiteMat = reg.track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.36, metalness: 0.16 }));

    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = -0.5;
    hull.castShadow = true;
    this.cargoShipGroup.add(hull);

    const keelStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.1, 0.72, 18.2)), waterlineMat);
    keelStripe.position.set(0, 0.16, -0.8);
    this.cargoShipGroup.add(keelStripe);

    // Compact rear wheelhouse with glowing bridge windows & radar mast
    const bridgeHouse = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.6, 4.4, 3.2)), whiteMat);
    bridgeHouse.position.set(0, 4.0, -7.4);
    bridgeHouse.castShadow = true;
    this.cargoShipGroup.add(bridgeHouse);

    const bridgeWindow = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.74, 0.62, 0.85)), this.lampGlowMat);
    bridgeWindow.position.set(0, 5.25, -5.9);
    this.cargoShipGroup.add(bridgeWindow);

    const radarMast = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.09, 0.16, 2.6, 6)), titaniumMat);
    radarMast.position.set(0, 7.3, -7.4);
    this.cargoShipGroup.add(radarMast);

    // 22 Instanced Colorful Nordic Maritime Shipping Containers clearly visible in 3/4 oblique view!
    const contGeo = reg.track(new THREE.BoxGeometry(1.38, 1.05, 2.85));
    const contMat = reg.track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.48, metalness: 0.32 }));
    const contInst = new THREE.InstancedMesh(contGeo, contMat, 22);
    const contColors = [
      new THREE.Color('#0284c7'),
      new THREE.Color('#d97706'),
      new THREE.Color('#dc2626'),
      new THREE.Color('#0d9488'),
      new THREE.Color('#1d4ed8'),
    ];
    const dummy = new THREE.Object3D();
    let ci = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const layers = row === 3 ? 1 : 2;
        for (let ly = 0; ly < layers && ci < 22; ly++) {
          dummy.position.set((col - 1) * 1.52, 2.75 + ly * 1.08, -3.2 + row * 3.15);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          contInst.setMatrixAt(ci, dummy.matrix);
          contInst.setColorAt(ci, contColors[(ci * 3 + row) % contColors.length]);
          ci++;
        }
      }
    }
    contInst.instanceMatrix.needsUpdate = true;
    if (contInst.instanceColor) contInst.instanceColor.needsUpdate = true;
    this.cargoShipGroup.add(contInst);

    // Oblique 42 deg channel heading so pointed bow, hull, colorful containers & stern bridge all shine!
    this.cargoShipGroup.position.set(-14, 0, 32);
    this.cargoShipGroup.rotation.y = Math.PI - 0.72;
    this.scene.add(this.cargoShipGroup);

    const patrolHull = new THREE.Mesh(reg.track(new THREE.ConeGeometry(0.95, 4.6, 6)), whiteMat);
    patrolHull.rotation.x = Math.PI / 2;
    patrolHull.scale.set(1, 1, 0.45);
    patrolHull.position.y = 0.25;
    const patrolCabin = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.1, 0.78, 1.5)), this.beaconMat);
    patrolCabin.position.set(0, 0.76, -0.35);
    this.patrolBoatGroup.add(patrolHull, patrolCabin);
    this.patrolBoatGroup.position.set(20, 0, -18);
    this.scene.add(this.patrolBoatGroup);
  }

  // -------------------------------------------------------------------------
  // Public State Updates & Camera Transitions
  // -------------------------------------------------------------------------

  public updateState(next: BridgeSceneState): void {
    const prevCamera = this.state.cameraPreset;
    const prevCutaway = this.state.cutawayEnabled;
    const prevLighting = `${this.state.lightingPreset}|${this.state.timeOfDayHours.toFixed(2)}`;
    this.state = next;

    if (next.cameraPreset !== prevCamera) {
      this.flyToCameraPreset(next.cameraPreset);
    } else if (next.cutawayEnabled && !prevCutaway) {
      this.flyToCameraPreset('BOX_CUTAWAY');
    }

    const nextLighting = `${next.lightingPreset}|${next.timeOfDayHours.toFixed(2)}`;
    if (nextLighting !== prevLighting) {
      this.applyAtmosphereAndLighting(0);
      this.runtime.invalidateShadows();
    }

    this.syncFeaUniforms();
    this.updateDynamicStayCables(next.transientTimeSec);
  }

  public flyToCameraPreset(preset: CameraPreset): void {
    const spec = CAMERA_PRESETS[preset];
    this.camTargetPos.set(...spec.pos);
    this.camTargetLook.set(...spec.target);
    if (this.camera.position.distanceTo(this.camTargetPos) > 45) {
      this.camera.position.lerp(this.camTargetPos, 0.72);
      this.controls.target.lerp(this.camTargetLook, 0.72);
    }
    this.cameraAnimating = true;
  }

  public focusWorldPoint(worldPos: readonly [number, number, number], offset: readonly [number, number, number] = [8, 6, 22]): void {
    this.camTargetLook.set(worldPos[0], worldPos[1], worldPos[2]);
    this.camTargetPos.set(worldPos[0] + offset[0], worldPos[1] + offset[1], worldPos[2] + offset[2]);
    this.cameraAnimating = true;
  }

  public clearMeasurements(): void {
    this.rulerTool.clear();
    this.rulerDraftActive = false;
  }

  // -------------------------------------------------------------------------
  // Atmosphere, Lighting & Static FEA Uniform Sync (called on state mutation)
  // -------------------------------------------------------------------------

  private applyAtmosphereAndLighting(timeSec: number): void {
    const hours = this.state.timeOfDayHours;
    const isStorm = this.state.lightingPreset === 'storm';
    const atm = this.pmrem.applyToScene(this.scene, this.runtime.renderer, hours, 'vernal', {
      sunLight: this.sunLight,
      moonLight: this.moonLight,
      hemiLight: this.hemiLight,
      fog: this.fog,
      sunDistance: 165,
    });

    if (isStorm) {
      this.sunLight.intensity *= 0.45;
      this.hemiLight.color.set('#64748b');
      this.hemiLight.groundColor.set('#1e293b');
      this.hemiLight.intensity = 0.88;
      this.fog.color.set('#475569');
      this.fog.density = 0.00125;
      this.scene.environmentIntensity = 0.72;
      this.skyMat.uniforms.uCloudCoverage.value = 0.96;
      (this.skyMat.uniforms.uHorizonColor.value as THREE.Color).set('#526378');
      (this.skyMat.uniforms.uMidSkyColor.value as THREE.Color).set('#344254');
      (this.skyMat.uniforms.uZenithColor.value as THREE.Color).set('#1e293b');
      (this.waterMat.uniforms.uHorizonColor.value as THREE.Color).set('#526378');
      (this.waterMat.uniforms.uWaterDeepColor.value as THREE.Color).set('#0b1929');
      (this.waterMat.uniforms.uWaterShallowColor.value as THREE.Color).set('#1e384b');
      this.waterMat.uniforms.uFogDensity.value = 0.00125;
    } else {
      this.skyMat.uniforms.uCloudCoverage.value = this.state.lightingPreset === 'daylight' ? 0.42 : 0.6;
      updateSkyUniforms(this.skyMat, atm, timeSec);
      updateWaterUniforms(this.waterMat, atm, timeSec);
    }

    const su = this.deckStressMat.uniforms;
    (su.uSunDirection.value as THREE.Vector3).set(atm.sunDirection[0], atm.sunDirection[1], atm.sunDirection[2]);
    (su.uSunColor.value as THREE.Color).set(isStorm ? '#94a3b8' : atm.sunColorHex);
    (su.uAmbientColor.value as THREE.Color).set(isStorm ? '#64748b' : atm.ambientSkyHex);

    const cu = this.cutawayMat.uniforms;
    (cu.uSunDirection.value as THREE.Vector3).set(atm.sunDirection[0], atm.sunDirection[1], atm.sunDirection[2]);
    (cu.uSunColor.value as THREE.Color).set(isStorm ? '#cbd5e1' : atm.sunColorHex);
    (cu.uAmbientColor.value as THREE.Color).set(isStorm ? '#64748b' : atm.ambientSkyHex);

    const nightBoost = atm.nightFactor * 2.4 + atm.goldenFactor * 0.95 + (isStorm ? 0.85 : 0.0);
    this.lampGlowMat.emissiveIntensity = 0.65 + nightBoost * 1.45;
    this.pylonFloodMat.emissiveIntensity = 0.35 + atm.nightFactor * 2.8 + atm.goldenFactor * 0.75;

    const key = `${this.state.lightingPreset}|${hours.toFixed(1)}`;
    if (key !== this.lastLightingKey) {
      this.lastLightingKey = key;
      this.runtime.invalidateShadows();
    }
  }

  private syncFeaUniforms(): void {
    const { request, analysis, fieldMode, cutawayEnabled, cutawayStationRatio, showWindRibbons } = this.state;
    const stressArr = this.deckStressMat.uniforms.uSegmentStress.value as number[];
    const segs = analysis.segments;
    const yieldMpa = request.steelYieldMpa;
    const maxMoment = Math.max(1.0, ...segs.map((s) => Math.abs(s.verticalMomentMnm)));

    for (let i = 0; i < SEG_COUNT_VISUAL; i++) {
      const segIdx = Math.min(segs.length - 1, Math.floor((i / SEG_COUNT_VISUAL) * segs.length));
      const seg = segs[segIdx];
      let val = seg.vonMisesMpa / yieldMpa;
      if (fieldMode === 'bending-moment') {
        val = Math.abs(seg.verticalMomentMnm) / maxMoment;
      } else if (fieldMode === 'axial-cable') {
        val = Math.min(1.0, seg.singleHangerTensionKn / Math.max(1.0, analysis.peakSingleHangerKn * 1.12));
      } else if (fieldMode === 'retrofit-diff') {
        const relief = Math.abs(analysis.retrofitComparison.vonMisesDeltaPct) / 55.0;
        val = Math.max(0.05, Math.min(1.0, 0.72 - relief * 0.58 + (seg.vonMisesMpa / yieldMpa) * 0.25));
      }
      stressArr[i] = Math.max(0.05, Math.min(1.0, val));
    }

    this.deckStressMat.uniforms.uOverlayMix.value =
      fieldMode === 'archviz' ? 0.14 : fieldMode === 'retrofit-diff' ? 0.86 : 0.78;
    this.deckStressMat.uniforms.uDiffMode.value = fieldMode === 'retrofit-diff' ? 1.0 : 0.0;

    const cutX = -HALF_SPAN + cutawayStationRatio * WORLD_SPAN;
    this.deckStressMat.uniforms.uCutEnabled.value = cutawayEnabled ? 1.0 : 0.0;
    this.deckStressMat.uniforms.uCutCenterX.value = cutX;
    this.cutawayGroup.position.x = cutX;
    this.cutawayOuterShell.visible = cutawayEnabled;
    // Boost baked self-lit interior sheen cleanly when cutaway opens (zero dynamic PointLights!)
    this.cutawayDiaphragmMat.emissiveIntensity = cutawayEnabled ? 0.68 : 0.18;
    this.cutawayTendonMat.emissiveIntensity = cutawayEnabled ? 0.74 : 0.22;
    updateSectionCutawayUniforms(
      this.cutawayMat,
      cutawayEnabled ? 0.05 : 1000,
      cutawayEnabled,
      [0, 0, -1],
    );

    this.cfrpLaminateGroup.visible = request.cfrpRetrofit;
    this.windRibbonGroup.visible = (showWindRibbons || request.windSpeedMs >= 52.0) && request.windSpeedMs >= 8.0;
    this.windRibbonMat.uniforms.uOpacity.value = Math.min(0.62, 0.18 + (request.windSpeedMs / 65.0) * 0.42);

    this.tmdGlowMat.emissive.set(request.tmdEnabled ? '#10b981' : '#f59e0b');
    this.tmdGlowMat.color.set(request.tmdEnabled ? '#10b981' : '#f59e0b');
  }

  // Zero-allocation per-frame stay cable + collar updater (hides front stays & collars inside open cutaway!)
  private updateDynamicStayCables(phaseTimeSec: number): void {
    const { request, analysis, cutawayEnabled, cutawayStationRatio } = this.state;
    const cutX = -HALF_SPAN + cutawayStationRatio * WORLD_SPAN;
    const scratch = this.runtime.scratch;

    if (request.pointLoadMassTons > 0) {
      const px = -HALF_SPAN + request.pointLoadPositionRatio * WORLD_SPAN;
      const localDefl = this.sampleDeckDisplacement(request.pointLoadPositionRatio, phaseTimeSec);
      this.heavyPointConvoyGroup.visible = true;
      this.heavyPointConvoyGroup.position.set(px, DECK_Y + DECK_DEPTH * 0.5 + 0.08 - localDefl.yDrop, -0.7);
    } else {
      this.heavyPointConvoyGroup.visible = false;
    }

    let snappedCursor = 0;

    for (let i = 0; i < this.stayMeta.length; i++) {
      const meta = this.stayMeta[i];
      const cableData = analysis.stayCables[i];
      const u = cableData.spanPositionRatio;
      const disp = this.sampleDeckDisplacement(u, phaseTimeSec);
      const deckAnchorY = DECK_Y + 0.1 - disp.yDrop;
      const insideCutawayBay = cutawayEnabled && Math.abs(meta.anchorX - cutX) < 9.4;

      if (cableData.snapped) {
        scratch.mat4A.makeScale(0, 0, 0);
        this.stayCableInst.setMatrixAt(i * 2, scratch.mat4A);
        this.stayCableInst.setMatrixAt(i * 2 + 1, scratch.mat4A);
        this.collarInst.setMatrixAt(i * 2, scratch.mat4A);
        this.collarInst.setMatrixAt(i * 2 + 1, scratch.mat4A);

        const sway = Math.sin(phaseTimeSec * 3.8 + i) * 1.1;
        if (snappedCursor + 1 < 12) {
          this.composeSegmentMatrix(
            scratch.vec3A.set(meta.pylonX, meta.pylonAnchorY, 1.08),
            scratch.vec3B.set(
              meta.pylonX + (meta.anchorX - meta.pylonX) * 0.34 + sway,
              meta.pylonAnchorY - 12.5,
              2.2 + sway * 0.4,
            ),
            scratch.mat4A,
          );
          this.snappedStubInst.setMatrixAt(snappedCursor++, scratch.mat4A);

          this.composeSegmentMatrix(
            scratch.vec3A.set(meta.anchorX, deckAnchorY, DECK_WIDTH * 0.46),
            scratch.vec3B.set(
              meta.anchorX + (meta.pylonX - meta.anchorX) * 0.22 - sway * 0.4,
              deckAnchorY + 2.8,
              DECK_WIDTH * 0.46 + 0.4,
            ),
            scratch.mat4A,
          );
          this.snappedStubInst.setMatrixAt(snappedCursor++, scratch.mat4A);
        }

        this.composeSegmentMatrix(
          scratch.vec3A.set(meta.anchorX, deckAnchorY, DECK_WIDTH * 0.46),
          scratch.vec3B.set(meta.pylonX, meta.pylonAnchorY, 1.08),
          scratch.mat4A,
        );
        this.cableHitInst.setMatrixAt(i, scratch.mat4A);
      } else {
        const util = cableData.utilizationPct;
        const isSelected = this.state.selectedElementId === `cable-${meta.index}`;
        if (isSelected) {
          scratch.colorA.set('#fde047');
        } else if (util >= 52) {
          scratch.colorA.set('#ef4444');
        } else if (util >= 42) {
          scratch.colorA.set('#f59e0b');
        } else {
          scratch.colorA.set('#dbe4ef');
        }

        const twistRoll = Math.sin(disp.twistRad) * (DECK_WIDTH * 0.46);

        // Front-plane stay cable + collar (cleanly hidden inside open cutaway bay so zero cables/collars float!)
        if (insideCutawayBay) {
          scratch.mat4A.makeScale(0, 0, 0);
          this.stayCableInst.setMatrixAt(i * 2, scratch.mat4A);
          this.collarInst.setMatrixAt(i * 2, scratch.mat4A);
        } else {
          this.composeSegmentMatrix(
            scratch.vec3A.set(meta.anchorX, deckAnchorY + twistRoll, DECK_WIDTH * 0.46),
            scratch.vec3B.set(meta.pylonX, meta.pylonAnchorY, 1.08),
            scratch.mat4A,
          );
          this.stayCableInst.setMatrixAt(i * 2, scratch.mat4A);
          this.stayCableInst.setColorAt(i * 2, scratch.colorA);
          this.cableHitInst.setMatrixAt(i, scratch.mat4A);

          this.composeCollarMatrix(
            scratch.vec3A.set(meta.anchorX, deckAnchorY + twistRoll, DECK_WIDTH * 0.46),
            scratch.vec3B.set(meta.pylonX, meta.pylonAnchorY, 1.08),
            scratch.mat4B,
          );
          this.collarInst.setMatrixAt(i * 2, scratch.mat4B);
        }

        // Rear-plane stay cable + collar (anchored cleanly behind the cutaway rear wall)
        this.composeSegmentMatrix(
          scratch.vec3A.set(meta.anchorX, deckAnchorY - twistRoll, -DECK_WIDTH * 0.46),
          scratch.vec3B.set(meta.pylonX, meta.pylonAnchorY, -1.08),
          scratch.mat4A,
        );
        this.stayCableInst.setMatrixAt(i * 2 + 1, scratch.mat4A);
        this.stayCableInst.setColorAt(i * 2 + 1, scratch.colorA);

        if (insideCutawayBay) {
          this.cableHitInst.setMatrixAt(i, scratch.mat4A);
        }

        this.composeCollarMatrix(
          scratch.vec3A.set(meta.anchorX, deckAnchorY - twistRoll, -DECK_WIDTH * 0.46),
          scratch.vec3B.set(meta.pylonX, meta.pylonAnchorY, -1.08),
          scratch.mat4B,
        );
        this.collarInst.setMatrixAt(i * 2 + 1, scratch.mat4B);
      }
    }

    scratch.mat4A.makeScale(0, 0, 0);
    while (snappedCursor < 12) {
      this.snappedStubInst.setMatrixAt(snappedCursor++, scratch.mat4A);
    }

    this.stayCableInst.instanceMatrix.needsUpdate = true;
    if (this.stayCableInst.instanceColor) this.stayCableInst.instanceColor.needsUpdate = true;
    this.collarInst.instanceMatrix.needsUpdate = true;
    this.snappedStubInst.instanceMatrix.needsUpdate = true;
    this.cableHitInst.instanceMatrix.needsUpdate = true;
  }

  private composeSegmentMatrix(p0: THREE.Vector3, p1: THREE.Vector3, out: THREE.Matrix4): void {
    const scratch = this.runtime.scratch;
    scratch.vec3C.subVectors(p1, p0);
    const len = scratch.vec3C.length();
    scratch.vec3D.copy(p0).addScaledVector(scratch.vec3C, 0.5);
    if (len > 1e-4) {
      scratch.vec3C.multiplyScalar(1 / len);
      scratch.quatA.setFromUnitVectors(UP_AXIS, scratch.vec3C);
    } else {
      scratch.quatA.identity();
    }
    out.compose(scratch.vec3D, scratch.quatA, scratch.vec3C.set(1, Math.max(0.01, len), 1));
  }

  private composeCollarMatrix(p0: THREE.Vector3, p1: THREE.Vector3, out: THREE.Matrix4): void {
    const scratch = this.runtime.scratch;
    scratch.vec3C.subVectors(p1, p0);
    const len = scratch.vec3C.length();
    if (len > 1e-4) {
      scratch.vec3C.multiplyScalar(1 / len);
      scratch.quatA.setFromUnitVectors(UP_AXIS, scratch.vec3C);
    } else {
      scratch.quatA.identity();
    }
    scratch.vec3D.copy(p0).addScaledVector(scratch.vec3C, 0.3);
    out.compose(scratch.vec3D, scratch.quatA, this.scratchVecE.set(1, 1, 1));
  }

  private sampleDeckDisplacement(u: number, tSec: number): { yDrop: number; twistRad: number } {
    const { request, analysis } = this.state;
    const segIdx = Math.min(analysis.segments.length - 1, Math.max(0, Math.floor(u * analysis.segments.length)));
    const seg = analysis.segments[segIdx];

    const convoyCenterU = (tSec * 0.032) % 1.0;
    const movingWave =
      request.truckConvoyCount > 0 ? 0.22 * Math.exp(-Math.pow((u - convoyCenterU) / 0.14, 2)) : 0.0;

    const seismicWave =
      request.seismicPgaG > 0
        ? request.seismicPgaG * 0.95 * Math.sin(tSec * 3.8 + u * Math.PI) * Math.sin(Math.PI * u)
        : 0.0;

    const omegaT = 2.0 * Math.PI * Math.max(0.18, analysis.torsionalFlutterFreqHz) * 2.4;
    const twistOsc = Math.sin(tSec * omegaT);
    const twistRad = ((seg.torsionalTwistDeg * Math.PI) / 180.0) * twistOsc * 1.12;

    const yDrop = seg.verticalDeflectionM * 0.42 + movingWave + seismicWave;
    return { yDrop, twistRad };
  }

  // -------------------------------------------------------------------------
  // Per-Frame Zero-Allocation Animation Loop
  // -------------------------------------------------------------------------

  private onFrame(dt: number, elapsedSec: number): void {
    const animSec = this.state.motionPaused
      ? this.state.transientTimeSec
      : elapsedSec + this.state.transientTimeSec * 0.15;

    if (this.cameraAnimating) {
      dampVector3(this.camera.position, this.camTargetPos, 5.2, dt);
      dampVector3(this.controls.target, this.camTargetLook, 5.6, dt);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.08 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.08
      ) {
        this.cameraAnimating = false;
      }
    }
    this.controls.update();

    const scratch = this.runtime.scratch;
    const cutX = -HALF_SPAN + this.state.cutawayStationRatio * WORLD_SPAN;
    const upY = DECK_DEPTH * 0.5 + 0.055;

    // 1. Update Instanced Deck Segments (ZERO allocations!)
    for (let i = 0; i < SEG_COUNT_VISUAL; i++) {
      const u = (i + 0.5) / SEG_COUNT_VISUAL;
      const x = -HALF_SPAN + u * WORLD_SPAN;
      const disp = this.sampleDeckDisplacement(u, animSec);
      const y = DECK_Y - disp.yDrop;
      const inCutWindow = this.state.cutawayEnabled && Math.abs(x - cutX) < 8.8;

      scratch.quatA.setFromAxisAngle(X_AXIS, disp.twistRad);
      scratch.vec3A.set(x, y, 0);
      scratch.vec3B.set(1, 1, 1);
      scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3B);
      this.deckBoxInst.setMatrixAt(i, scratch.mat4A);
      this.deckHitInst.setMatrixAt(i, scratch.mat4A);

      if (inCutWindow) {
        scratch.mat4B.makeScale(0, 0, 0);
      } else {
        scratch.vec3C.set(0, upY, 0).applyQuaternion(scratch.quatA).add(scratch.vec3A);
        scratch.mat4B.compose(scratch.vec3C, scratch.quatA, scratch.vec3B);
      }
      this.deckRoadInst.setMatrixAt(i, scratch.mat4B);

      for (let b = 0; b < 2; b++) {
        const zSign = b === 0 ? -1 : 1;
        if (inCutWindow && zSign > 0) {
          scratch.mat4B.makeScale(0, 0, 0);
        } else {
          scratch.vec3C
            .set(0, DECK_DEPTH * 0.5 + 0.22, zSign * (DECK_WIDTH * 0.42))
            .applyQuaternion(scratch.quatA)
            .add(scratch.vec3A);
          scratch.mat4B.compose(scratch.vec3C, scratch.quatA, scratch.vec3B);
        }
        this.deckBarrierInst.setMatrixAt(i * 2 + b, scratch.mat4B);
      }

      if (i % 2 === 0) {
        const li = i >> 1;
        if (inCutWindow) {
          scratch.mat4B.makeScale(0, 0, 0);
          this.lampPoleInst.setMatrixAt(li, scratch.mat4B);
          this.lampArmInst.setMatrixAt(li, scratch.mat4B);
          this.lampHeadInst.setMatrixAt(li * 2, scratch.mat4B);
          this.lampHeadInst.setMatrixAt(li * 2 + 1, scratch.mat4B);
        } else {
          scratch.vec3C.set(0, DECK_DEPTH * 0.5 + 1.6, 0).applyQuaternion(scratch.quatA).add(scratch.vec3A);
          scratch.mat4B.compose(scratch.vec3C, scratch.quatA, scratch.vec3B);
          this.lampPoleInst.setMatrixAt(li, scratch.mat4B);

          scratch.vec3C.set(0, DECK_DEPTH * 0.5 + 3.18, 0).applyQuaternion(scratch.quatA).add(scratch.vec3A);
          scratch.mat4B.compose(scratch.vec3C, scratch.quatA, scratch.vec3B);
          this.lampArmInst.setMatrixAt(li, scratch.mat4B);

          for (let h = 0; h < 2; h++) {
            scratch.vec3C
              .set(0, DECK_DEPTH * 0.5 + 3.14, (h === 0 ? -1 : 1) * 0.62)
              .applyQuaternion(scratch.quatA)
              .add(scratch.vec3A);
            scratch.mat4B.compose(scratch.vec3C, scratch.quatA, scratch.vec3B);
            this.lampHeadInst.setMatrixAt(li * 2 + h, scratch.mat4B);
          }
        }
      }
    }
    this.deckBoxInst.instanceMatrix.needsUpdate = true;
    this.deckRoadInst.instanceMatrix.needsUpdate = true;
    this.deckBarrierInst.instanceMatrix.needsUpdate = true;
    this.lampPoleInst.instanceMatrix.needsUpdate = true;
    this.lampArmInst.instanceMatrix.needsUpdate = true;
    this.lampHeadInst.instanceMatrix.needsUpdate = true;
    this.deckHitInst.instanceMatrix.needsUpdate = true;

    // 2. TMD counter-phase pendulum inside box-girder chamber
    const midDisp = this.sampleDeckDisplacement(this.state.cutawayStationRatio, animSec);
    this.cutawayGroup.position.y = DECK_Y - midDisp.yDrop;
    this.cutawayGroup.rotation.x = midDisp.twistRad;
    const tmdStroke = this.state.request.tmdEnabled ? -midDisp.twistRad * 5.4 : 0.0;
    this.tmdPendulumGroup.position.z = dampValue(
      this.tmdPendulumGroup.position.z,
      Math.max(-0.9, Math.min(0.9, tmdStroke)),
      10,
      dt,
    );

    // 3. Lightweight dynamic stay cable + shader time update (no redundant static FEA rebuild!)
    this.deckStressMat.uniforms.uTime.value = animSec;
    updateVolumetricFieldUniforms(this.windRibbonMat, animSec * (0.65 + this.state.request.windSpeedMs / 36.0));
    this.updateDynamicStayCables(animSec);

    // 4. Instanced Traffic Convoy riding directly on flexing deck (ZERO Euler allocations!)
    const laneZ = [-1.45, -0.52, 0.52, 1.45];
    let truckIdx = 0;
    let carIdx = 0;
    const moveStep = this.state.motionPaused ? 0 : dt;
    const activeTrucks = Math.min(16, Math.max(2, Math.round(this.state.request.truckConvoyCount * 0.45)));

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.x += v.speed * moveStep;
      if (v.x > 80) v.x = -80;
      if (v.x < -80) v.x = 80;

      const inMain = v.x >= -HALF_SPAN && v.x <= HALF_SPAN;
      const u = Math.max(0, Math.min(1, (v.x + HALF_SPAN) / WORLD_SPAN));
      const disp = inMain ? this.sampleDeckDisplacement(u, animSec) : { yDrop: 0, twistRad: 0 };
      const z = laneZ[v.lane];
      const yDeck = DECK_Y + DECK_DEPTH * 0.5 + 0.06 - disp.yDrop + Math.sin(disp.twistRad) * z;
      const heading = v.speed >= 0 ? 0 : Math.PI;
      const hiddenByCut = this.state.cutawayEnabled && Math.abs(v.x - cutX) < 9.5;

      this.scratchEuler.set(disp.twistRad, heading, 0);
      scratch.quatA.setFromEuler(this.scratchEuler);

      if (v.isTruck) {
        const visibleScale = truckIdx < activeTrucks && !hiddenByCut ? 1 : 0;
        const dirSign = v.speed >= 0 ? 1 : -1;
        scratch.vec3A.set(v.x + dirSign * 1.48, yDeck + 0.34, z);
        scratch.vec3B.set(visibleScale, visibleScale, visibleScale);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3B);
        this.truckCabInst.setMatrixAt(truckIdx, scratch.mat4A);

        scratch.vec3A.set(v.x, yDeck + 0.39, z);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3B);
        this.truckTrailerInst.setMatrixAt(truckIdx, scratch.mat4A);
        truckIdx++;
      } else {
        const s = hiddenByCut ? 0 : 1;
        scratch.vec3A.set(v.x, yDeck + 0.18, z);
        scratch.vec3B.set(s, s, s);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3B);
        this.carBodyInst.setMatrixAt(carIdx, scratch.mat4A);
        carIdx++;
      }
    }
    this.truckCabInst.instanceMatrix.needsUpdate = true;
    this.truckTrailerInst.instanceMatrix.needsUpdate = true;
    this.carBodyInst.instanceMatrix.needsUpdate = true;

    // 5. Passing Oblique-Course Nordic Cargo Ship & Patrol Boat + Synced Kelvin Wakes
    // Ship glides obliquely across channel (dir = (+sin(0.72), -cos(0.72)) = (+0.659, -0.752))
    const shipTravel = (animSec * 1.45) % 88;
    const shipX = -18 + shipTravel * 0.659;
    const shipZ = 34 - shipTravel * 0.752;
    this.cargoShipGroup.position.set(shipX, Math.sin(animSec * 1.2) * 0.09, shipZ);
    this.cargoShipGroup.rotation.z = Math.sin(animSec * 0.9) * 0.025;
    const shipWakeAngle = Math.atan2(-0.752, 0.659);

    const patrolZ = -34 + ((animSec * 2.2) % 86);
    this.patrolBoatGroup.position.set(20, Math.sin(animSec * 2.2) * 0.08, patrolZ);

    const atm = evaluateDiurnalAtmosphere(this.state.timeOfDayHours, 'vernal');
    this.waterMat.uniforms.uWaveSpeed.value = 0.72 + (this.state.request.windSpeedMs / 55.0) * 1.15;
    updateWaterUniforms(this.waterMat, atm, animSec, [
      [shipX, shipZ, shipWakeAngle, 1.0],
      [20, patrolZ, Math.PI * 0.5, 0.58],
    ]);
    if (this.state.lightingPreset !== 'storm') {
      updateSkyUniforms(this.skyMat, atm, animSec);
    } else {
      this.skyMat.uniforms.uTime.value = animSec;
      (this.waterMat.uniforms.uHorizonColor.value as THREE.Color).set('#526378');
      (this.waterMat.uniforms.uWaterDeepColor.value as THREE.Color).set('#0b1929');
      (this.waterMat.uniforms.uWaterShallowColor.value as THREE.Color).set('#1e384b');
    }

    // 6. Throttled HUD projection telemetry
    if (this.callbacks.onHudUpdate && (elapsedSec - this.lastHudPushSec >= 0.18 || this.lastHudPushSec < 0)) {
      this.lastHudPushSec = elapsedSec;
      const w = this.runtime.container.clientWidth || 900;
      const h = this.runtime.container.clientHeight || 600;
      const pins = this.calloutManager.projectVisiblePins(
        this.calloutAnchors,
        { hoveredId: this.hoveredId, selectedId: this.state.selectedElementId },
        this.camera,
        w,
        h,
      );
      const measurements = this.rulerTool.projectAll(this.camera, w, h, 'm');
      const liveMetrics = window.__TVT_STAGE_METRICS__;
      this.callbacks.onHudUpdate({
        fps: liveMetrics?.fpsRolling ?? 60,
        renderTier: this.runtime.renderTier,
        activeTriangles: liveMetrics?.totalTriangles ?? 0,
        drawCalls: liveMetrics?.drawCalls ?? 0,
        calloutPins: pins,
        measurements,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Direct 3D Raycast Picking + Live Two-Click 3D Measurement Ruler
  // -------------------------------------------------------------------------

  private raycastAtClientPos(clientX: number, clientY: number): { element: PickedBridgeElement; point: THREE.Vector3 } | null {
    const dom = this.runtime.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const scratch = this.runtime.scratch;
    scratch.vec2A.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    scratch.raycaster.setFromCamera(scratch.vec2A, this.camera);
    const hits = scratch.raycaster.intersectObjects(this.pickTargets, false);

    for (const hit of hits) {
      const kind = hit.object.userData.pickKind as string | undefined;
      if (kind === 'cable-instanced' && hit.instanceId !== undefined) {
        const meta = this.stayMeta[hit.instanceId];
        if (meta) {
          const uk = getStayCableSpanRatio(meta.index);
          return {
            point: hit.point,
            element: {
              id: `cable-${meta.index}`,
              kind: 'cable',
              label: `Stay Cable C${meta.index} (${meta.index <= 12 ? 'North' : 'South'} Harp)`,
              index: meta.index,
              spanRatio: uk,
              worldPos: [hit.point.x, hit.point.y, hit.point.z],
            },
          };
        }
      }
      if (kind === 'deck-instanced' && hit.instanceId !== undefined) {
        const idx = hit.instanceId;
        const u = (idx + 0.5) / SEG_COUNT_VISUAL;
        return {
          point: hit.point,
          element: {
            id: `deck-seg-${idx}`,
            kind: 'deck',
            label: `Deck Segment S${idx + 1} (${Math.round(u * this.state.request.mainSpanM)} m)`,
            index: idx,
            spanRatio: u,
            worldPos: [hit.point.x, hit.point.y, hit.point.z],
          },
        };
      }
      const el = hit.object.userData.pickElement as PickedBridgeElement | undefined;
      if (el) {
        return { element: el, point: hit.point };
      }
    }
    return null;
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.disposed) return;
    const hit = this.raycastAtClientPos(e.clientX, e.clientY);

    // Live rubber-band 3D Measurement Ruler preview while drafting second endpoint
    if (this.state.interactionTool === 'measure' && this.rulerDraftActive && hit) {
      this.rulerTool.updateDraftEnd([hit.point.x, hit.point.y, hit.point.z]);
    }

    const nextHoverId = hit?.element.id ?? null;
    if (nextHoverId !== this.hoveredId) {
      this.hoveredId = nextHoverId;
      this.runtime.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      this.callbacks.onHoverElement?.(hit?.element ?? null);
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.cameraAnimating = false;
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.disposed) return;
    const dragDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dragDist > 6) return;

    const hit = this.raycastAtClientPos(e.clientX, e.clientY);
    if (!hit) return;

    if (this.state.interactionTool === 'measure') {
      const pt: readonly [number, number, number] = [hit.point.x, hit.point.y, hit.point.z];
      if (!this.rulerDraftActive) {
        if (this.rulerTool.getPins().length >= 3) {
          this.rulerTool.clear();
        }
        this.rulerTool.beginDraft(pt);
        this.rulerDraftActive = true;
      } else {
        this.rulerTool.updateDraftEnd(pt);
        this.rulerTool.commitDraft();
        this.rulerDraftActive = false;
      }
      return;
    }

    this.callbacks.onPickElement?.(hit.element);
  };

  private readonly wheelZoomOffset = new THREE.Vector3();

  private readonly handleWheel = (e: WheelEvent): void => {
    if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
    e.preventDefault();
    this.cameraAnimating = false;
    this.wheelZoomOffset.copy(this.camera.position).sub(this.controls.target);
    const curDist = this.wheelZoomOffset.length();
    const nextDist = THREE.MathUtils.clamp(curDist * (1 + e.deltaY * 0.0012), this.controls.minDistance, this.controls.maxDistance);
    this.wheelZoomOffset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(this.wheelZoomOffset);
  };

  private attachPointerListeners(): void {
    const dom = this.runtime.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const dom = this.runtime.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    this.controls.dispose();
    this.pmrem.dispose();
    this.runtime.dispose();
  }
}
