import './style.css';
import * as THREE from 'three';
import { LightingSystem } from './scene/lighting.js';
import { loadAndCalibrateCampus } from './scene/modelSetup.js';
import { CameraManager } from './scene/cameraManager.js';
import { RaycastPicker } from './scene/raycastPicker.js';
import { SpatialLabelsManager } from './scene/spatialLabels.js';
import { classifyBuildingPart } from './zones.js';

// --- DOM Elements ---
const viewportEl = document.getElementById('viewport');
const labelsLayerEl = document.getElementById('labels-layer');
const loadingOverlayEl = document.getElementById('loading-overlay');
const loadingBarEl = document.getElementById('loading-bar');
const loadingStatusEl = document.getElementById('loading-status');
const calibrationBadgeEl = document.getElementById('calibration-badge');

const btnCamPersp = document.getElementById('btn-cam-persp');
const btnCamIso = document.getElementById('btn-cam-iso');
const btnToggleLabels = document.getElementById('btn-toggle-labels');
const btnToggleHud = document.getElementById('btn-toggle-hud');
const hudToggleText = document.getElementById('hud-toggle-text');
const controlDrawerEl = document.getElementById('control-drawer');
const inspectorCardEl = document.getElementById('inspector-card');

const timeButtons = document.querySelectorAll('.seg-btn[data-time]');
const focusButtons = document.querySelectorAll('.focus-btn[data-focus]');

const btnToggleDoor = document.getElementById('btn-toggle-door');
const doorStatusText = document.getElementById('door-status-text');
const hvacSlider = document.getElementById('hvac-slider');
const hvacStatusPill = document.getElementById('hvac-status-pill');
const hvacTempReadout = document.getElementById('hvac-temp-readout');
const hvacRpmReadout = document.getElementById('hvac-rpm-readout');
const btnToggleHelpers = document.getElementById('btn-toggle-helpers');

// Inspector UI elements
const inspectorTitle = document.getElementById('inspector-title');
const inspectorSubtitle = document.getElementById('inspector-subtitle');
const inspectorBody = document.getElementById('inspector-body');
const inspectorHint = document.getElementById('inspector-hint');
const inspectorMesh = document.getElementById('inspector-mesh');
const inspectorZone = document.getElementById('inspector-zone');
const inspectorMaterial = document.getElementById('inspector-material');
const inspectorStatus = document.getElementById('inspector-status');
const inspectorDesc = document.getElementById('inspector-desc');
const btnClearSelection = document.getElementById('btn-clear-selection');

// --- 1. WebGLRenderer & Scene Setup (Lab 03 Req 1) ---
const scene = new THREE.Scene();

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewportEl.clientWidth, viewportEl.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewportEl.appendChild(renderer.domElement);

// --- 2. Core Subsystems ---
const lighting = new LightingSystem(scene, renderer);
const cameraManager = new CameraManager(renderer.domElement);
let campusData = null;
let doorOpen = false;
let hudHidden = false;
let animFrameId = null;

// Focus zoom multipliers for Isometric Orthographic camera
const ISO_FOCUS_ZOOMS = {
  overview: 1.05,
  entrance: 2.3,
  coffee: 3.1,
  signage: 2.1,
  rooftop: 2.6,
};

function focusLandmark(key) {
  if (!campusData || !campusData.focusTargets[key]) return;
  const preset = campusData.focusTargets[key];
  cameraManager.focusOn(preset.position, preset.target, ISO_FOCUS_ZOOMS[key] || 1.5);

  focusButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.focus === key);
  });
}

const spatialLabels = new SpatialLabelsManager(labelsLayerEl, (focusKey) => {
  focusLandmark(focusKey);
});

const picker = new RaycastPicker(
  renderer.domElement,
  () => cameraManager.camera,
  () => campusData?.campusGroup || null,
  (selection) => {
    if (!selection) {
      inspectorTitle.textContent = 'Click any building part';
      inspectorSubtitle.textContent = 'คลิกที่ส่วนใดก็ได้ของตึกหรือรอบตึกเพื่อดูรายละเอียด';
      inspectorBody.classList.add('hidden');
      inspectorHint.classList.remove('hidden');
      btnClearSelection.classList.add('hidden');
      return;
    }

    const rawName = selection.mesh.name || 'Unnamed Mesh';
    const info = classifyBuildingPart(rawName);

    inspectorTitle.textContent = info.title;
    inspectorSubtitle.textContent = info.subtitle;
    inspectorMesh.textContent = rawName.replace(/_/g, ' ');
    inspectorZone.textContent = info.zone;
    inspectorMaterial.textContent = selection.materialName.replace(/_/g, ' ');
    inspectorStatus.textContent = info.status;
    inspectorDesc.textContent = info.description;

    inspectorBody.classList.remove('hidden');
    inspectorHint.classList.add('hidden');
    btnClearSelection.classList.remove('hidden');
  }
);

// --- 3. Load & Calibrate TGGS Campus GLB (Lab 03 Req 2) ---
async function initCampus() {
  try {
    campusData = await loadAndCalibrateCampus(scene, (pct) => {
      loadingBarEl.style.width = `${Math.max(15, pct).toFixed(0)}%`;
      loadingStatusEl.textContent = `กำลังโหลดโมเดล TGGS_Campus_3D.glb (${pct.toFixed(0)}%)...`;
    });

    // Bind night-mode Street Lamps & Lobby lighting to calibrated positions
    lighting.bindCampusLights(campusData.nightBindings);

    // Update calibration readout in top bar
    const { rawSize, calibratedSize } = campusData.calibrationInfo;
    calibrationBadgeEl.textContent = `Box3: ${rawSize.x.toFixed(1)}m → ${calibratedSize.x.toFixed(2)}m (${campusData.meshCount} meshes)`;

    // Snap initial overview camera cleanly
    const overview = campusData.focusTargets.overview;
    cameraManager.snapImmediate(overview.position, overview.target);

    // Register 3D-Projected Spatial HTML Labels (Lab 03 Req 3)
    const { landmarks } = campusData;
    spatialLabels.addLabel({
      id: 'signage',
      title: 'TGGS KMUTNB',
      meta: 'Facade',
      dotClass: 'orange',
      worldPos: landmarks.signage,
      facingNormal: new THREE.Vector3(0, 0.2, 1),
      focusKey: 'signage',
    });
    spatialLabels.addLabel({
      id: 'entrance',
      title: 'Main Entrance',
      meta: 'CLOSED',
      dotClass: '',
      worldPos: landmarks.entrance,
      facingNormal: new THREE.Vector3(0, 0.2, -1),
      focusKey: 'entrance',
    });
    spatialLabels.addLabel({
      id: 'coffee',
      title: 'Rocker Coffee',
      meta: 'G-Floor',
      dotClass: 'amber',
      worldPos: landmarks.coffee,
      facingNormal: new THREE.Vector3(0, 0.2, -1),
      focusKey: 'coffee',
    });
    spatialLabels.addLabel({
      id: 'rooftop',
      title: 'Rooftop HVAC',
      meta: '42°C',
      dotClass: '',
      worldPos: landmarks.rooftop,
      facingNormal: null,
      focusKey: 'rooftop',
    });

    // Apply initial telemetry state
    applyHvacTelemetry(Number(hvacSlider.value));

    loadingBarEl.style.width = '100%';
    loadingStatusEl.textContent = 'พร้อมใช้งาน! Ready to explore TGGS Campus';
    setTimeout(() => {
      loadingOverlayEl.classList.add('fade-out');
    }, 280);
  } catch (err) {
    console.error('Failed to load TGGS GLB model:', err);
    loadingStatusEl.textContent = `โหลดโมเดลไม่สำเร็จ: ${err.message}`;
  }
}

// --- 4. UI Control Wiring ---
function setCameraMode(mode) {
  cameraManager.setMode(mode);
  btnCamPersp.classList.toggle('active', mode === 'perspective');
  btnCamIso.classList.toggle('active', mode === 'isometric');
}

btnCamPersp.addEventListener('click', () => setCameraMode('perspective'));
btnCamIso.addEventListener('click', () => setCameraMode('isometric'));

btnToggleLabels.addEventListener('click', () => {
  const next = !spatialLabels.visible;
  spatialLabels.setVisible(next);
  btnToggleLabels.classList.toggle('active', next);
});

btnToggleHud.addEventListener('click', () => {
  hudHidden = !hudHidden;
  controlDrawerEl.classList.toggle('collapsed', hudHidden);
  inspectorCardEl.classList.toggle('collapsed', hudHidden);
  hudToggleText.textContent = hudHidden ? 'Show UI' : 'Hide UI';
});

timeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.time;
    lighting.applyPreset(mode);
    timeButtons.forEach((b) => b.classList.toggle('active', b === btn));
  });
});

focusButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    focusLandmark(btn.dataset.focus);
  });
});

btnToggleDoor.addEventListener('click', () => {
  doorOpen = !doorOpen;
  btnToggleDoor.classList.toggle('active', doorOpen);
  btnToggleDoor.setAttribute('aria-pressed', String(doorOpen));
  doorStatusText.textContent = doorOpen ? 'OPEN' : 'CLOSED';
  spatialLabels.updateLabelMeta('entrance', doorOpen ? 'OPEN' : 'CLOSED', doorOpen ? 'orange' : '');
});

function applyHvacTelemetry(tempC) {
  if (!campusData) return;
  const state = campusData.hvacUnit.setTelemetryTemp(tempC);

  hvacTempReadout.textContent = `${state.tempC}°C`;
  hvacRpmReadout.textContent = `${state.rpm.toLocaleString()} RPM`;

  hvacStatusPill.className = `status-pill ${state.level}`;
  hvacStatusPill.textContent = state.level.toUpperCase();

  const dotClass = state.level === 'critical' ? 'red' : state.level === 'warning' ? 'amber' : '';
  spatialLabels.updateLabelMeta('rooftop', `${state.tempC}°C • ${state.rpm} RPM`, dotClass);
}

hvacSlider.addEventListener('input', (e) => {
  applyHvacTelemetry(Number(e.target.value));
});

btnToggleHelpers.addEventListener('click', () => {
  if (!campusData) return;
  const next = !campusData.debugHelpers.visible;
  campusData.debugHelpers.visible = next;
  btnToggleHelpers.classList.toggle('active', next);
  btnToggleHelpers.setAttribute('aria-pressed', String(next));
  btnToggleHelpers.textContent = next ? 'ON' : 'OFF';
});

btnClearSelection.addEventListener('click', () => {
  picker.clearSelection();
});

// Keyboard shortcuts for smooth demo presentations
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const key = e.key.toLowerCase();
  if (key === '1') focusLandmark('overview');
  else if (key === '2') focusLandmark('entrance');
  else if (key === '3') focusLandmark('coffee');
  else if (key === '4') focusLandmark('signage');
  else if (key === '5') focusLandmark('rooftop');
  else if (key === 'c') setCameraMode(cameraManager.mode === 'perspective' ? 'isometric' : 'perspective');
  else if (key === 'l') btnToggleLabels.click();
  else if (key === 'h') btnToggleHud.click();
  else if (key === 'd') btnToggleDoor.click();
});

// --- 5. Responsive Resize ---
function handleResize() {
  const w = viewportEl.clientWidth;
  const h = viewportEl.clientHeight;
  cameraManager.resize(w, h);
  renderer.setSize(w, h);
}
window.addEventListener('resize', handleResize);

// --- 6. Render Loop ---
const clock = new THREE.Clock();

function animate() {
  animFrameId = requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (campusData) {
    // Pivot #1: Smoothly swing Main Glazed Doors around left jamb hinge (Y-axis)
    if (campusData.doorPivot) {
      const targetAngle = doorOpen ? Math.PI * 0.42 : 0;
      const alpha = 1 - Math.exp(-7 * dt);
      campusData.doorPivot.rotation.y = THREE.MathUtils.lerp(
        campusData.doorPivot.rotation.y,
        targetAngle,
        alpha
      );
    }

    // Pivot #2: Spin Rooftop HVAC Fan blades via THREE.Group joint
    campusData.hvacUnit.update(dt);

    if (campusData.debugHelpers.visible) {
      campusData.boxHelper.update();
    }
  }

  cameraManager.update(dt);
  renderer.render(scene, cameraManager.camera);
  spatialLabels.update(cameraManager.camera, viewportEl.clientWidth, viewportEl.clientHeight);
}

// --- 7. Full GPU Cleanup on Unload (AI Code Audit Best Practice) ---
function disposeScene() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  window.removeEventListener('resize', handleResize);
  picker.dispose();
  cameraManager.dispose();
  spatialLabels.dispose();
  lighting.dispose();

  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const val of Object.values(m)) {
          if (val && val.isTexture) val.dispose();
        }
        m.dispose();
      });
    }
  });
  renderer.dispose();
}
window.addEventListener('beforeunload', disposeScene);

// Boot
initCampus();
animate();
