import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// True Isometric angles: 45° azimuth, atan(1/sqrt(2)) ≈ 35.264° elevation
const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const ISO_AZIMUTH = Math.PI / 4;

export class CameraManager {
  constructor(domElement) {
    this.domElement = domElement;
    this.mode = 'perspective';
    this.orthoHalfHeight = 0.85;

    const aspect = domElement.clientWidth / Math.max(domElement.clientHeight, 1);

    // Tight near/far ratio (0.02..40) prevents Z-fighting on calibrated 2.0m scene
    this.perspCamera = new THREE.PerspectiveCamera(42, aspect, 0.02, 40);
    this.perspCamera.position.set(1.25, 0.9, 1.35);

    this.orthoCamera = new THREE.OrthographicCamera(
      -this.orthoHalfHeight * aspect,
      this.orthoHalfHeight * aspect,
      this.orthoHalfHeight,
      -this.orthoHalfHeight,
      0.02,
      40
    );
    this.orthoCamera.position.set(2.0, 2.0, 2.0);

    this.activeCamera = this.perspCamera;

    this.controls = new OrbitControls(this.activeCamera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 4.6;
    this.controls.maxPolarAngle = Math.PI * 0.485; // Keep camera above ground horizon

    // Lerp Tween state
    this._isTweening = false;
    this._goalPos = new THREE.Vector3();
    this._goalTarget = new THREE.Vector3();
    this._goalZoom = 1;

    // Immediately cancel camera lerp when user manually drags/zooms OrbitControls
    this.controls.addEventListener('start', () => {
      this._isTweening = false;
    });
  }

  get camera() {
    return this.activeCamera;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    const prevCam = this.activeCamera;
    const target = this.controls.target.clone();
    this._isTweening = false;

    if (mode === 'isometric') {
      const dist = 3.2;
      const horiz = dist * Math.cos(ISO_ELEVATION);
      const isoPos = new THREE.Vector3(
        target.x + horiz * Math.sin(ISO_AZIMUTH),
        target.y + dist * Math.sin(ISO_ELEVATION),
        target.z + horiz * Math.cos(ISO_AZIMUTH)
      );
      this.orthoCamera.position.copy(isoPos);
      this.orthoCamera.zoom = 1.05;
      this.orthoCamera.updateProjectionMatrix();
      this.activeCamera = this.orthoCamera;
    } else {
      // Restore perspective from current viewing direction at comfortable distance
      const dir = prevCam.position.clone().sub(target).normalize();
      const dist = Math.min(Math.max(1.65 / Math.max(this.orthoCamera.zoom, 0.5), 0.55), 2.4);
      this.perspCamera.position.copy(target).addScaledVector(dir, dist);
      this.perspCamera.updateProjectionMatrix();
      this.activeCamera = this.perspCamera;
    }

    this.mode = mode;
    this.controls.object = this.activeCamera;
    this.controls.target.copy(target);
    this.controls.update();
  }

  focusOn(position, target, orthoZoom = 1.2) {
    this._goalTarget.copy(target);

    if (this.mode === 'isometric') {
      const dist = 3.0;
      const horiz = dist * Math.cos(ISO_ELEVATION);
      // Keep isometric angle from whichever side (front +Z or entrance -Z) the target faces
      const sideSign = position.z < target.z ? -1 : 1;
      const az = sideSign > 0 ? ISO_AZIMUTH : Math.PI + ISO_AZIMUTH;
      this._goalPos.set(
        target.x + horiz * Math.sin(az),
        target.y + dist * Math.sin(ISO_ELEVATION),
        target.z + horiz * Math.cos(az)
      );
      this._goalZoom = orthoZoom;
    } else {
      this._goalPos.copy(position);
    }

    this._isTweening = true;
  }

  snapImmediate(position, target) {
    this._isTweening = false;
    this.activeCamera.position.copy(position);
    this.controls.target.copy(target);
    this.controls.update();
  }

  resize(width, height) {
    const aspect = width / Math.max(height, 1);

    this.perspCamera.aspect = aspect;
    this.perspCamera.updateProjectionMatrix();

    this.orthoCamera.left = -this.orthoHalfHeight * aspect;
    this.orthoCamera.right = this.orthoHalfHeight * aspect;
    this.orthoCamera.top = this.orthoHalfHeight;
    this.orthoCamera.bottom = -this.orthoHalfHeight;
    this.orthoCamera.updateProjectionMatrix();
  }

  update(dt) {
    if (this._isTweening) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      this.activeCamera.position.lerp(this._goalPos, alpha);
      this.controls.target.lerp(this._goalTarget, alpha);

      if (this.mode === 'isometric') {
        this.orthoCamera.zoom = THREE.MathUtils.lerp(this.orthoCamera.zoom, this._goalZoom, alpha);
        this.orthoCamera.updateProjectionMatrix();
      }

      const posDone = this.activeCamera.position.distanceToSquared(this._goalPos) < 0.00008;
      const tgtDone = this.controls.target.distanceToSquared(this._goalTarget) < 0.00008;
      if (posDone && tgtDone) {
        this._isTweening = false;
      }
    }

    this.controls.update();
  }

  dispose() {
    this.controls.dispose();
  }
}
