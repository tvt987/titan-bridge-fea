import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from '../engine/structuralFea';
import { formatFpsTelemetry } from '../engine/wave9Runtime';
import type { TranslationBundle } from '../i18n/translations';

export type CameraPreset = 'SPAN' | 'TOWER' | 'DECK-TWIST';

interface Bridge3DViewportProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  cameraPreset: CameraPreset;
  motionPaused: boolean;
  cameraResetToken: number;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onToggleMotionPaused: () => void;
  t: TranslationBundle;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  SPAN: { pos: [34, 15.5, 36], target: [0, 5.2, 0] },
  TOWER: { pos: [-14, 14.5, 19], target: [-22, 9.0, 0] },
  'DECK-TWIST': { pos: [14, 6.2, 11.5], target: [0, 4.4, 0] },
};

function stressToColor(vonMisesMpa: number): THREE.Color {
  const safe = new THREE.Color(0x0369a1);
  const cobalt = new THREE.Color(0x1e3a8a);
  const amber = new THREE.Color(0xd97706);
  const red = new THREE.Color(0xdc2626);

  if (vonMisesMpa <= 155) {
    return safe.clone().lerp(cobalt, Math.max(0, (vonMisesMpa - 90) / 65) * 0.45);
  }
  if (vonMisesMpa <= 235) {
    const t = (vonMisesMpa - 155) / 80;
    return safe.clone().lerp(amber, t);
  }
  const t = Math.min(1, (vonMisesMpa - 235) / 80);
  return amber.clone().lerp(red, t);
}

function stressToHex(vonMisesMpa: number): string {
  if (vonMisesMpa >= 280) return '#DC2626';
  if (vonMisesMpa >= 180) return '#D97706';
  return '#0369A1';
}

export default function Bridge3DViewport({
  request,
  analysis,
  cameraPreset,
  motionPaused,
  cameraResetToken,
  onCameraPresetChange,
  onToggleMotionPaused,
  t,
}: Bridge3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const liveStateRef = useRef({ request, analysis, cameraPreset, motionPaused });
  liveStateRef.current = { request, analysis, cameraPreset, motionPaused };

  const cameraTargetRef = useRef({
    pos: new THREE.Vector3(...CAMERA_PRESETS.SPAN.pos),
    lookAt: new THREE.Vector3(...CAMERA_PRESETS.SPAN.target),
    lerping: false,
  });

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    cameraTargetRef.current.pos.set(...preset.pos);
    cameraTargetRef.current.lookAt.set(...preset.target);
    cameraTargetRef.current.lerping = true;
  }, [cameraPreset, cameraResetToken]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(320, mount.clientWidth || 960);
    const height = Math.max(320, mount.clientHeight || 460);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.replaceChildren(renderer.domElement);
    setWebglFailed(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeaf0f7);
    scene.fog = new THREE.FogExp2(0xeaf0f7, 0.0062);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 260);
    camera.position.set(...CAMERA_PRESETS.SPAN.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 8;
    controls.maxDistance = 88;
    controls.target.set(...CAMERA_PRESETS.SPAN.target);
    const onControlStart = () => {
      cameraTargetRef.current.lerping = false;
    };
    controls.addEventListener('start', onControlStart);

    // Studio Daylight Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffcf5, 1.35);
    sun.position.set(28, 44, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 120;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 35;
    sun.shadow.camera.bottom = -35;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-25, 18, -28);
    scene.add(rim);

    // Water Strait & Blueprint Drafting Grid
    const waterGeo = new THREE.PlaneGeometry(180, 140);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xd7e6f5,
      roughness: 0.35,
      metalness: 0.1,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    water.receiveShadow = true;
    scene.add(water);

    const grid = new THREE.GridHelper(130, 52, 0x94a3b8, 0xcbd5e1);
    grid.position.y = 0.03;
    scene.add(grid);

    // Scaled Bridge Geometry Coordinates (Main Span = 46 world units, Deck Y = 4.6, Tower Top Y = 17.8)
    const spanWorld = 46;
    const halfSpan = spanWorld / 2; // 23
    const sideSpan = 16;
    const deckY = 4.6;
    const deckHalfZ = 1.75;
    const towerTopY = 17.4;

    const towerSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.38,
      metalness: 0.45,
    });
    const towerAccentMat = new THREE.MeshStandardMaterial({
      color: 0x0f295c,
      roughness: 0.32,
      metalness: 0.58,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.8,
      metalness: 0.05,
    });
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.3,
      metalness: 0.65,
    });

    // Build Twin Architectural H-Towers & Concrete Caissons
    const buildTower = (xPos: number) => {
      const group = new THREE.Group();
      group.position.set(xPos, 0, 0);

      // Foundation Caisson Pier
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 6.8), concreteMat);
      pier.position.y = 1.1;
      pier.receiveShadow = true;
      pier.castShadow = true;
      group.add(pier);

      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.45, 7.2), towerAccentMat);
      pierCap.position.y = 2.25;
      group.add(pierCap);

      // Twin H-Tower Steel Columns
      const colGeo = new THREE.BoxGeometry(0.95, towerTopY - 2.2, 0.95);
      for (const zSign of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, towerSteelMat);
        col.position.set(0, 2.2 + (towerTopY - 2.2) / 2, zSign * (deckHalfZ + 0.55));
        col.castShadow = true;
        group.add(col);

        // Tower Saddle Cap
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 1.25), towerAccentMat);
        saddle.position.set(0, towerTopY + 0.2, zSign * (deckHalfZ + 0.55));
        group.add(saddle);
      }

      // Horizontal Portal Cross-Struts (below deck, mid, upper, crown)
      const strutHeights = [3.6, 8.8, 13.0, 16.6];
      const strutSpan = (deckHalfZ + 0.55) * 2;
      for (const yH of strutHeights) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, strutSpan), towerSteelMat);
        strut.position.set(0, yH, 0);
        strut.castShadow = true;
        group.add(strut);
      }

      // Diagonal X-Bracing between upper portals
      const diagLen = Math.hypot(strutSpan - 0.8, 3.8);
      const diagGeo = new THREE.BoxGeometry(0.32, 0.28, diagLen);
      for (const yMid of [10.9, 14.8]) {
        for (const angleSign of [-1, 1]) {
          const brace = new THREE.Mesh(diagGeo, towerAccentMat);
          brace.position.set(0, yMid, 0);
          brace.rotation.x = angleSign * Math.atan2(3.8, strutSpan - 0.8);
          group.add(brace);
        }
      }

      scene.add(group);
    };

    buildTower(-halfSpan);
    buildTower(halfSpan);

    // Concrete Abutment Anchorages at both ends
    for (const xSign of [-1, 1]) {
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 6.2), concreteMat);
      anchor.position.set(xSign * (halfSpan + sideSpan), 2.6, 0);
      anchor.castShadow = true;
      anchor.receiveShadow = true;
      scene.add(anchor);

      // Side approach static deck
      const sideDeck = new THREE.Mesh(
        new THREE.BoxGeometry(sideSpan - 0.6, 0.72, deckHalfZ * 2),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.25 }),
      );
      sideDeck.position.set(xSign * (halfSpan + sideSpan / 2), deckY, 0);
      sideDeck.castShadow = true;
      scene.add(sideDeck);
    }

    // Dynamic Parabolic Main Cables + Backstays
    const cableSagWorld = 11.4;
    const cableMidY = towerTopY - cableSagWorld; // 6.0 (clearance above deckY=4.6)

    const cableElevationAtU = (u: number, sagRatioScale: number) => {
      const sagW = Math.min(12.2, Math.max(6.0, cableSagWorld * sagRatioScale));
      const baseMid = towerTopY - sagW;
      return baseMid + 4 * sagW * Math.pow(u - 0.5, 2);
    };

    const mainCableMeshes: THREE.Mesh[] = [];
    const buildMainCables = (sagRatioScale: number) => {
      for (const mesh of mainCableMeshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
      }
      mainCableMeshes.length = 0;

      for (const zSign of [-1, 1]) {
        const zCable = zSign * (deckHalfZ + 0.55);
        // Main span parabola
        const mainPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const x = -halfSpan + u * spanWorld;
          const y = cableElevationAtU(u, sagRatioScale);
          mainPts.push(new THREE.Vector3(x, y, zCable));
        }
        const mainCurve = new THREE.CatmullRomCurve3(mainPts);
        const mainTube = new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 48, 0.24, 10, false), cableMat);
        mainTube.castShadow = true;
        scene.add(mainTube);
        mainCableMeshes.push(mainTube);

        // Left & right backstay cables
        for (const xSign of [-1, 1]) {
          const backPts: THREE.Vector3[] = [];
          for (let i = 0; i <= 14; i++) {
            const s = i / 14;
            const x = xSign * (halfSpan + s * sideSpan);
            const y = towerTopY * (1 - s) + (deckY + 0.4) * s - 1.4 * s * (1 - s);
            backPts.push(new THREE.Vector3(x, y, zCable));
          }
          const backCurve = new THREE.CatmullRomCurve3(backPts);
          const backTube = new THREE.Mesh(new THREE.TubeGeometry(backCurve, 18, 0.22, 8, false), cableMat);
          scene.add(backTube);
          mainCableMeshes.push(backTube);
        }
      }
    };
    buildMainCables(1.0);
    let lastSagScale = 1.0;

    // Articulated Main-Span Box-Girder Deck Segments (28 segments) + Dynamic Suspender Hangers
    const numVisualSegs = 28;
    const segLen = spanWorld / numVisualSegs;
    const deckSegGroups: THREE.Group[] = [];
    const deckSegMats: THREE.MeshStandardMaterial[] = [];

    const hangerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
    const unitCylGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6);
    const hangersLeft: THREE.Mesh[] = [];
    const hangersRight: THREE.Mesh[] = [];

    const boxGeo = new THREE.BoxGeometry(segLen * 0.96, 0.68, deckHalfZ * 2);
    const roadGeo = new THREE.BoxGeometry(segLen * 0.96, 0.07, deckHalfZ * 1.65);
    const fairingGeo = new THREE.BoxGeometry(segLen * 0.96, 0.24, 0.36);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const stripeGeo = new THREE.BoxGeometry(segLen * 0.52, 0.09, 0.1);

    for (let i = 0; i < numVisualSegs; i++) {
      const u = (i + 0.5) / numVisualSegs;
      const x = -halfSpan + u * spanWorld;

      const segGroup = new THREE.Group();
      segGroup.position.set(x, deckY, 0);

      const segMat = new THREE.MeshStandardMaterial({
        color: 0x0369a1,
        roughness: 0.38,
        metalness: 0.35,
      });
      deckSegMats.push(segMat);

      const girder = new THREE.Mesh(boxGeo, segMat);
      girder.castShadow = true;
      girder.receiveShadow = true;
      segGroup.add(girder);

      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.y = 0.36;
      segGroup.add(road);

      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 0.39;
      segGroup.add(stripe);

      // Edge aerodynamic wind fairings
      for (const zSign of [-1, 1]) {
        const fairing = new THREE.Mesh(fairingGeo, segMat);
        fairing.position.set(0, -0.05, zSign * (deckHalfZ + 0.14));
        segGroup.add(fairing);
      }

      scene.add(segGroup);
      deckSegGroups.push(segGroup);

      // Left & Right vertical suspender hanger rods
      const hL = new THREE.Mesh(unitCylGeo, hangerMat);
      const hR = new THREE.Mesh(unitCylGeo, hangerMat);
      scene.add(hL, hR);
      hangersLeft.push(hL);
      hangersRight.push(hR);
    }

    // Internal Tuned Mass Damper (TMD) Counter-Phase Pendulum Blocks (visible when TMD engaged)
    const tmdGroup = new THREE.Group();
    const tmdBlocks: { mesh: THREE.Mesh; u: number; x: number }[] = [];
    const tmdMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7,
    });
    const tmdBlockGeo = new THREE.BoxGeometry(1.35, 0.75, 1.55);
    for (const uPos of [0.25, 0.38, 0.5, 0.62, 0.75]) {
      const x = -halfSpan + uPos * spanWorld;
      const mesh = new THREE.Mesh(tmdBlockGeo, tmdMat);
      mesh.position.set(x, deckY - 0.95, 0);
      tmdGroup.add(mesh);
      tmdBlocks.push({ mesh, u: uPos, x });
    }
    scene.add(tmdGroup);

    // Moving Live Truck Convoy Vehicles
    const maxTrucksVisual = 14;
    const trucks: { group: THREE.Group; offsetU: number; laneZ: number; dir: number }[] = [];
    const truckCabMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.3 });
    const truckTrailerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 });
    const cabGeo = new THREE.BoxGeometry(0.45, 0.48, 0.42);
    const trailerGeo = new THREE.BoxGeometry(1.15, 0.56, 0.46);

    for (let i = 0; i < maxTrucksVisual; i++) {
      const tg = new THREE.Group();
      const trailer = new THREE.Mesh(trailerGeo, truckTrailerMat);
      trailer.position.set(-0.22, 0.28, 0);
      const cab = new THREE.Mesh(cabGeo, truckCabMat);
      cab.position.set(0.55, 0.24, 0);
      tg.add(trailer, cab);
      const dir = i % 2 === 0 ? 1 : -1;
      if (dir < 0) tg.rotation.y = Math.PI;
      scene.add(tg);
      trucks.push({
        group: tg,
        offsetU: (i / maxTrucksVisual) * 0.92 + 0.04,
        laneZ: dir > 0 ? 0.68 : -0.68,
        dir,
      });
    }

    // Aerodynamic Crosswind Streamline Ribbons
    const windArrows: { mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }[] = [];
    const windGeo = new THREE.CylinderGeometry(0.035, 0.035, 3.2, 6);
    windGeo.rotateX(Math.PI / 2);
    const windMat = new THREE.MeshBasicMaterial({ color: 0x0369a1, transparent: true, opacity: 0.58 });
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(windGeo, windMat);
      const bx = -halfSpan * 0.9 + (i / 21) * (spanWorld * 0.9);
      const by = deckY + 0.6 + ((i % 3) - 1) * 1.1;
      scene.add(m);
      windArrows.push({ mesh: m, baseX: bx, baseY: by, phase: (i * 0.37) % 1 });
    }

    // ResizeObserver for crisp responsive fitting
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(300, Math.floor(entry.contentRect.height));
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(mount);

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;
    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      prefersReducedMotion = ev.matches;
    };
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange);

    let isPageHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isInViewport = true;
    let lastFrameTime = performance.now();
    let simElapsed = 0;
    let fpsWindowStart = lastFrameTime;
    let fpsFrames = 0;
    let fpsFrameMsSum = 0;
    let rafId = 0;

    const shouldRunLoop = () => !isPageHidden && isInViewport;

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const animate = (now: number) => {
      if (!shouldRunLoop()) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const rawMs = Math.max(0, now - lastFrameTime);
      const dt = Math.min(Math.max(0, (now - lastFrameTime) / 1000), 0.05);
      lastFrameTime = now;

      const { request: curReq, analysis: curRes, motionPaused: isPaused } = liveStateRef.current;

      if (!isPaused && !prefersReducedMotion) {
        simElapsed += dt;
      }
      const elapsed = simElapsed;

      // Update cable sag if user adjusted sag/span ratio
      const sagRatioScale = (curReq.cableSagM / curReq.mainSpanM) / 0.1;
      if (Math.abs(sagRatioScale - lastSagScale) > 0.015) {
        buildMainCables(sagRatioScale);
        lastSagScale = sagRatioScale;
      }

      // Smooth frame-rate-independent damped camera preset interpolation
      if (cameraTargetRef.current.lerping) {
        const camAlpha = prefersReducedMotion ? 1 : 1 - Math.exp(-5.2 * dt);
        camera.position.lerp(cameraTargetRef.current.pos, camAlpha);
        controls.target.lerp(cameraTargetRef.current.lookAt, camAlpha);
        if (camera.position.distanceTo(cameraTargetRef.current.pos) < 0.08) {
          cameraTargetRef.current.lerping = false;
        }
      }

      // Dynamic Tacoma Flutter + Vertical Bending Kinematics
      const twistRadPeak = (curRes.activeTwistDeg * Math.PI) / 180;
      const visualTwistBoost = 1.65; // Architectural magnification for clear visual inspection
      const omegaT = 2.4 + curRes.torsionalFlutterFreqHz * 4.5;
      const omegaV = 1.4 + curRes.verticalBendingFreqHz * 4.0;
      const twistPhase = prefersReducedMotion ? 0.35 : Math.sin(elapsed * omegaT);
      const heavePhase = prefersReducedMotion ? 0 : Math.sin(elapsed * omegaV);

      const segs = curRes.segments;
      for (let i = 0; i < numVisualSegs; i++) {
        const u = (i + 0.5) / numVisualSegs;
        const srcIdx = Math.min(segs.length - 1, Math.floor(u * segs.length));
        const segData = segs[srcIdx];

        const modeTwist = Math.sin(Math.PI * u) * 0.65 + Math.sin(2 * Math.PI * u) * 0.45;
        const localTwist = twistRadPeak * visualTwistBoost * modeTwist * twistPhase;
        const localHeave =
          -(segData.verticalDeflectionM * 0.22) + Math.sin(Math.PI * u) * (0.04 + twistRadPeak * 1.1) * heavePhase;

        const sg = deckSegGroups[i];
        sg.position.y = deckY + localHeave;
        sg.rotation.x = localTwist;

        deckSegMats[i].color.copy(stressToColor(segData.vonMisesMpa));

        // Update Left & Right Vertical Suspender Hangers dynamically
        const cableY = cableElevationAtU(u, sagRatioScale);
        const zCable = deckHalfZ + 0.55;
        const deckEdgeYLeft = sg.position.y + Math.sin(localTwist) * deckHalfZ;
        const deckEdgeYRight = sg.position.y - Math.sin(localTwist) * deckHalfZ;

        const lenL = Math.max(0.25, cableY - deckEdgeYLeft);
        hangersLeft[i].scale.set(1, lenL, 1);
        hangersLeft[i].position.set(sg.position.x, deckEdgeYLeft + lenL * 0.5, -zCable);

        const lenR = Math.max(0.25, cableY - deckEdgeYRight);
        hangersRight[i].scale.set(1, lenR, 1);
        hangersRight[i].position.set(sg.position.x, deckEdgeYRight + lenR * 0.5, zCable);
      }

      // TMD Counter-Phase Oscillating Pendulum Blocks
      tmdGroup.visible = curReq.tmdEnabled;
      if (curReq.tmdEnabled) {
        const counterSwing = prefersReducedMotion
          ? 0
          : -Math.sin(elapsed * omegaT + 0.15) * (0.42 + (curReq.windSpeedMs / 75) * 0.55);
        for (const blk of tmdBlocks) {
          const modeFactor = Math.sin(Math.PI * blk.u);
          blk.mesh.position.z = counterSwing * modeFactor * 1.35;
          blk.mesh.position.y = deckY - 0.92 + Math.abs(counterSwing) * 0.14;
          blk.mesh.rotation.x = -counterSwing * 0.55;
        }
      }

      // Animate Live Truck Convoy
      const activeTruckCount = Math.min(maxTrucksVisual, Math.ceil(curReq.truckConvoyCount / 3));
      for (let i = 0; i < maxTrucksVisual; i++) {
        const tr = trucks[i];
        tr.group.visible = i < activeTruckCount;
        if (!tr.group.visible) continue;
        const uTruck = (((tr.offsetU + elapsed * 0.045 * tr.dir) % 1) + 1) % 1;
        const segIdx = Math.min(numVisualSegs - 1, Math.floor(uTruck * numVisualSegs));
        const hostSeg = deckSegGroups[segIdx];
        const xTruck = -halfSpan + uTruck * spanWorld;
        const twist = hostSeg.rotation.x;
        tr.group.position.set(
          xTruck,
          hostSeg.position.y + 0.42 - Math.sin(twist) * tr.laneZ,
          tr.laneZ * Math.cos(twist),
        );
        tr.group.rotation.x = twist;
      }

      // Animate Aerodynamic Crosswind Streamlines
      const windNorm = Math.min(1, curReq.windSpeedMs / 60);
      windMat.opacity = curReq.windSpeedMs < 2 ? 0.05 : 0.22 + windNorm * 0.55;
      windMat.color.setHex(
        curReq.windSpeedMs >= 42 ? 0xdc2626 : curReq.windSpeedMs >= 28 ? 0xd97706 : 0x0369a1,
      );
      const speed = 2.5 + curReq.windSpeedMs * 0.36;
      for (const wa of windArrows) {
        const zTravel = (((wa.phase + elapsed * speed * 0.06) % 1) - 0.5) * 26;
        wa.mesh.position.set(
          wa.baseX,
          wa.baseY + (prefersReducedMotion ? 0 : Math.sin(elapsed * 3 + wa.baseX) * 0.18 * windNorm),
          zTravel,
        );
        wa.mesh.scale.set(1, 1, 0.55 + windNorm * 0.9);
      }

      controls.update();
      renderer.render(scene, camera);

      // Throttled 500ms Live FPS / Frame-Time telemetry pill (zero 60Hz React re-renders)
      fpsFrames += 1;
      fpsFrameMsSum += rawMs;
      const elapsedWindow = now - fpsWindowStart;
      if (elapsedWindow >= 500 && fpsPillRef.current) {
        const fps = (fpsFrames * 1000) / Math.max(elapsedWindow, 1);
        const avgMs = fpsFrameMsSum / Math.max(fpsFrames, 1);
        const mode = prefersReducedMotion ? 'reduced' : isPaused ? 'paused' : 'live';
        fpsPillRef.current.textContent = formatFpsTelemetry(fps, avgMs, mode);
        fpsWindowStart = now;
        fpsFrames = 0;
        fpsFrameMsSum = 0;
      }
    };

    const startLoop = () => {
      if (rafId !== 0 || !shouldRunLoop()) return;
      lastFrameTime = performance.now();
      fpsWindowStart = lastFrameTime;
      fpsFrames = 0;
      fpsFrameMsSum = 0;
      rafId = window.requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      isPageHidden = document.hidden;
      if (isPageHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isInViewport = entries.some(
                (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.05,
              );
              if (isInViewport) {
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.05 },
          )
        : null;
    intersectionObserver?.observe(mount);

    // Keep cableMidY referenced cleanly to satisfy strict noUnusedLocals
    void cableMidY;

    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange);
      controls.removeEventListener('start', onControlStart);
      ro.disconnect();

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTexs = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points ||
          obj instanceof THREE.Sprite
        ) {
          if ('geometry' in obj && obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat || disposedMats.has(mat)) continue;
            disposedMats.add(mat);
            for (const val of Object.values(mat)) {
              if (val instanceof THREE.Texture && !disposedTexs.has(val)) {
                disposedTexs.add(val);
                val.dispose();
              }
            }
            mat.dispose();
          }
        }
      });

      controls.dispose();
      renderer.renderLists?.dispose();
      renderer.dispose();
      mount.replaceChildren();
    };
  }, []);

  return (
    <section className="bp-card viewport-card">
      <div className="viewport-header">
        <div>
          <h2 className="card-title">{t.viewport.title}</h2>
          <p className="card-subtitle">{t.viewport.subtitle}</p>
        </div>
        <div className="camera-preset-group" role="group" aria-label="Camera Presets">
          {(['SPAN', 'TOWER', 'DECK-TWIST'] as CameraPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`cam-btn ${cameraPreset === preset ? 'active' : ''}`}
              onClick={() => onCameraPresetChange(preset)}
            >
              {preset === 'SPAN'
                ? t.viewport.camSpan
                : preset === 'TOWER'
                  ? t.viewport.camTower
                  : t.viewport.camDeckTwist}
            </button>
          ))}
          <button
            type="button"
            className={`cam-btn ${motionPaused ? 'active' : ''}`}
            onClick={onToggleMotionPaused}
            title="Space"
          >
            {motionPaused ? t.viewport.motionResume : t.viewport.motionPause}
          </button>
          {!webglFailed && (
            <span ref={fpsPillRef} className="fps-telemetry-pill mono" aria-label="Live Frame Rate">
              60 FPS | 16.7ms
            </span>
          )}
        </div>
      </div>

      <div className="viewport-stage">
        {!webglFailed ? (
          <div ref={containerRef} className="three-canvas-host" aria-label="3D Suspension Bridge FEA Viewport" />
        ) : (
          <div className="svg-fallback-stage">
            <div className="fallback-banner">{t.viewport.fallbackBanner}</div>
            <svg viewBox="0 0 920 340" className="fallback-bridge-svg" role="img" aria-label="Suspension Bridge Blueprint Fallback">
              <rect x="0" y="0" width="920" height="340" fill="#EAF0F7" />
              <line x1="20" y1="265" x2="900" y2="265" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="6 4" />
              <rect x="190" y="54" width="16" height="218" fill="#1E3A8A" />
              <rect x="714" y="54" width="16" height="218" fill="#1E3A8A" />
              <path d="M 40 218 Q 118 135 198 62 Q 460 228 722 62 Q 802 135 880 218" fill="none" stroke="#1E3A8A" strokeWidth="4" />
              {analysis.segments.map((seg, idx) => {
                const x = 208 + (idx / analysis.segments.length) * 504;
                const w = 504 / analysis.segments.length - 1;
                const u = seg.normalizedPosition;
                const cableY = 205 - (1 - 4 * Math.pow(u - 0.5, 2)) * 12 + 4 * 143 * Math.pow(u - 0.5, 2) - 143;
                return (
                  <g key={seg.index}>
                    <line x1={x + w / 2} y1={Math.max(66, 200 - (143 - Math.abs(cableY)))} x2={x + w / 2} y2={216} stroke="#64748B" strokeWidth="1" />
                    <rect x={x} y={214} width={Math.max(4, w)} height="10" fill={stressToHex(seg.vonMisesMpa)} />
                  </g>
                );
              })}
              <text x="460" y="305" textAnchor="middle" fill="#1E3A8A" fontFamily="monospace" fontSize="13" fontWeight="700">
                SPAN {request.mainSpanM}m // TWIST {analysis.activeTwistDeg.toFixed(2)} deg // MAX VM {analysis.maxVonMisesMpa.toFixed(1)} MPa
              </text>
            </svg>
          </div>
        )}

        <div className="viewport-hud-top">
          <span className={`hud-chip status-${analysis.status.toLowerCase()}`}>
            {t.statusLabels[analysis.status]}
          </span>
          <span className="hud-chip neutral">
            {t.viewport.windVectorLabel}: {request.windSpeedMs.toFixed(0)} m/s
          </span>
          {request.tmdEnabled && (
            <span className="hud-chip tmd-on">
              {t.viewport.tmdCounterPhase} (-{analysis.tmdAttenuationPct.toFixed(0)}%)
            </span>
          )}
        </div>

        <div className="viewport-hud-bottom">
          <div className="stress-legend">
            <span className="legend-item">
              <i className="swatch swatch-safe" />
              {t.viewport.legendSafe}
            </span>
            <span className="legend-item">
              <i className="swatch swatch-warn" />
              {t.viewport.legendWarn}
            </span>
            <span className="legend-item">
              <i className="swatch swatch-crit" />
              {t.viewport.legendCrit}
            </span>
          </div>
          <div className="hud-mono-readout">
            L={request.mainSpanM}m | f={request.cableSagM}m | U_crit={analysis.effectiveFlutterVelocityMs.toFixed(1)} m/s
          </div>
        </div>
      </div>
    </section>
  );
}
