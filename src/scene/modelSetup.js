import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRooftopHvacUnit } from './hvacUnit.js';

const TARGET_FIT_METERS = 2.0;

/**
 * Loads public/models/tggs_campus.glb, calibrates it via Box3 (center X/Z, ground min.y = 0,
 * uniform scale to 2.0m, shadow flags), extracts landmark bounds, builds THREE.Group pivots
 * for the Main Entrance Door hinge and Rooftop HVAC fan, and returns scene references.
 */
export async function loadAndCalibrateCampus(scene, onProgress) {
  const loader = new GLTFLoader();

  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      './models/tggs_campus.glb',
      resolve,
      (xhr) => {
        if (onProgress && xhr.total > 0) {
          onProgress(Math.min((xhr.loaded / xhr.total) * 100, 100));
        }
      },
      reject
    );
  });

  const rawModel = gltf.scene;
  rawModel.name = 'TGGS_Campus_Raw';

  // --- Step 1: Measure raw Box3 ---
  rawModel.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(rawModel);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  const rawMaxDim = Math.max(rawSize.x, rawSize.y, rawSize.z);
  const scaleFactor = TARGET_FIT_METERS / rawMaxDim;

  // --- Step 2: Center X/Z, ground bottom to y=0, and fit to 2.0m ---
  const campusGroup = new THREE.Group();
  campusGroup.name = 'TGGS_Campus_Calibrated';

  rawModel.scale.setScalar(scaleFactor);
  rawModel.position.set(
    -rawCenter.x * scaleFactor,
    -rawBox.min.y * scaleFactor,
    -rawCenter.z * scaleFactor
  );
  campusGroup.add(rawModel);
  scene.add(campusGroup);

  // --- Step 3: Enable Shadows & Collect Named Landmarks ---
  let meshCount = 0;
  let doorMesh = null;
  let roofMesh = null;
  let coffeeMesh = null;
  let signageMesh = null;
  let canopyMesh = null;
  let mainBuildingMesh = null;
  let streetMesh = null;
  const lampMeshes = [];
  const lobbyMeshes = [];

  rawModel.traverse((node) => {
    if (!node.isMesh) return;
    meshCount++;
    node.castShadow = true;
    node.receiveShadow = true;

    const lower = node.name.toLowerCase();
    if (lower.includes('main_glazed_doors') || lower.includes('main glazed doors')) {
      doorMesh = node;
    } else if (lower.includes('large_flat_roof') || lower.includes('large flat roof')) {
      roofMesh = node;
    } else if (lower.includes('rocker_coffee') || lower.includes('rocker coffee')) {
      coffeeMesh = node;
    } else if (lower.includes('road-side_tggs_feature') || lower.includes('road-side tggs feature')) {
      signageMesh = node;
    } else if (lower.includes('entrance_canopy') || lower.includes('entrance canopy')) {
      canopyMesh = node;
    } else if (lower.includes('main_academic_volume') || lower.includes('main academic volume')) {
      mainBuildingMesh = node;
    } else if (lower.includes('adjacent_street') || lower.includes('adjacent street')) {
      streetMesh = node;
    }

    if (lower.includes('street_lamp_head') || lower.includes('street lamp head')) {
      lampMeshes.push(node);
    }
    if (lower.includes('lobby_glass') || lower.includes('lobby glass')) {
      lobbyMeshes.push(node);
    }
  });

  campusGroup.updateMatrixWorld(true);
  const calibratedBox = new THREE.Box3().setFromObject(campusGroup);
  const calibratedSize = calibratedBox.getSize(new THREE.Vector3());

  // --- Articulation Pivot #1: Main Glazed Doors Hinge (THREE.Group at Left Jamb Edge) ---
  let doorPivot = null;
  let doorAnchorPos = null;
  if (doorMesh) {
    const doorBox = new THREE.Box3().setFromObject(doorMesh);
    const doorCenter = doorBox.getCenter(new THREE.Vector3());
    doorAnchorPos = new THREE.Vector3(doorCenter.x, doorBox.max.y + 0.035, doorCenter.z);

    doorPivot = new THREE.Group();
    doorPivot.name = 'Main_Door_Hinge_Pivot';
    // Hinge placed on left jamb edge (min.x) so positive Y rotation swings outward (-Z)
    doorPivot.position.set(doorBox.min.x, doorCenter.y, doorCenter.z);
    campusGroup.add(doorPivot);
    campusGroup.updateMatrixWorld(true);
    doorPivot.attach(doorMesh);
  }

  // --- Articulation Pivot #2: Rooftop HVAC Fan Unit ---
  const roofBox = roofMesh
    ? new THREE.Box3().setFromObject(roofMesh)
    : new THREE.Box3(
        new THREE.Vector3(-0.35, calibratedBox.max.y - 0.02, -0.18),
        new THREE.Vector3(0.35, calibratedBox.max.y, 0.18)
      );

  const hvacUnit = createRooftopHvacUnit(roofBox);
  campusGroup.add(hvacUnit.group);

  // --- Compute Calibrated Landmark Positions for Camera Focus & Spatial Labels ---
  const boxCenter = (obj, fallback) => {
    if (!obj) return fallback.clone();
    return new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
  };

  const mainCenter = boxCenter(mainBuildingMesh, new THREE.Vector3(0, 0.22, 0));
  const entranceCenter = boxCenter(canopyMesh, new THREE.Vector3(0, 0.08, -0.22));
  const coffeeCenter = boxCenter(coffeeMesh, new THREE.Vector3(0.03, 0.03, -0.19));
  const signageCenter = boxCenter(signageMesh, new THREE.Vector3(0.28, 0.34, 0.18));
  const hvacCenter = hvacUnit.getAnchorWorldPosition();

  const lampPositions = lampMeshes.map((m) =>
    new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())
  );

  // Compute subtle ground apron Y just below campus street slab to avoid Z-fighting
  let apronY = -0.002;
  if (streetMesh) {
    const sBox = new THREE.Box3().setFromObject(streetMesh);
    apronY = sBox.min.y - 0.002;
  }

  // --- Calibration Debug Helpers (BoxHelper + AxesHelper) ---
  const debugHelpers = new THREE.Group();
  debugHelpers.name = '__calibration_helpers__';
  debugHelpers.visible = false;

  const boxHelper = new THREE.BoxHelper(campusGroup, 0x14b8a6);
  const axesHelper = new THREE.AxesHelper(0.65);
  axesHelper.position.y = 0.004;
  debugHelpers.add(boxHelper, axesHelper);
  scene.add(debugHelpers);

  return {
    campusGroup,
    doorPivot,
    hvacUnit,
    debugHelpers,
    boxHelper,
    meshCount,
    calibrationInfo: {
      rawSize,
      calibratedSize,
      scaleFactor,
    },
    landmarks: {
      building: new THREE.Vector3(mainCenter.x, roofBox.max.y + 0.05, mainCenter.z),
      entrance: new THREE.Vector3(entranceCenter.x - 0.1, entranceCenter.y + 0.05, entranceCenter.z - 0.02),
      coffee: new THREE.Vector3(coffeeCenter.x + 0.08, coffeeCenter.y + 0.055, coffeeCenter.z - 0.03),
      signage: new THREE.Vector3(signageCenter.x, roofBox.max.y + 0.025, signageCenter.z + 0.02),
      rooftop: hvacCenter,
    },
    focusTargets: {
      overview: {
        target: new THREE.Vector3(mainCenter.x, mainCenter.y * 0.72, mainCenter.z),
        position: new THREE.Vector3(mainCenter.x + 1.15, mainCenter.y + 0.78, mainCenter.z + 1.32),
      },
      entrance: {
        target: new THREE.Vector3(entranceCenter.x, entranceCenter.y * 0.8, entranceCenter.z + 0.02),
        position: new THREE.Vector3(entranceCenter.x - 0.28, entranceCenter.y + 0.12, entranceCenter.z - 0.42),
      },
      coffee: {
        target: new THREE.Vector3(coffeeCenter.x, coffeeCenter.y + 0.015, coffeeCenter.z),
        position: new THREE.Vector3(coffeeCenter.x + 0.06, coffeeCenter.y + 0.04, coffeeCenter.z - 0.2),
      },
      signage: {
        target: new THREE.Vector3(signageCenter.x - 0.08, signageCenter.y, signageCenter.z),
        position: new THREE.Vector3(signageCenter.x + 0.28, signageCenter.y + 0.08, signageCenter.z + 0.52),
      },
      rooftop: {
        target: new THREE.Vector3(hvacCenter.x, hvacCenter.y - 0.03, hvacCenter.z),
        position: new THREE.Vector3(hvacCenter.x + 0.24, hvacCenter.y + 0.18, hvacCenter.z + 0.28),
      },
    },
    nightBindings: {
      lampPositions,
      lampMeshes,
      lobbyCenter: entranceCenter,
      lobbyMeshes,
      apronY,
    },
  };
}
