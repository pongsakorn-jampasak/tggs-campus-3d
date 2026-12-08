import * as THREE from 'three';

const DRAG_GUARD_PX = 5;

/**
 * 3D Raycaster with <5px Orbit Drag Guard and non-destructive per-mesh highlight.
 * Clones material on selection so shared PBR materials across other meshes are never mutated,
 * and properly disposes temporary highlight materials on deselect/cleanup.
 */
export class RaycastPicker {
  constructor(domElement, getCamera, getPickRoot, onSelect) {
    this.domElement = domElement;
    this.getCamera = getCamera;
    this.getPickRoot = getPickRoot;
    this.onSelect = onSelect;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this.selectedMesh = null;
    this._originalMaterial = null;
    this._highlightMaterial = null;

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);

    domElement.addEventListener('pointerdown', this._onPointerDown);
    domElement.addEventListener('pointerup', this._onPointerUp);
    domElement.addEventListener('pointermove', this._onPointerMove);
  }

  _updateNDC(event) {
    const rect = this.domElement.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _castRay() {
    const root = this.getPickRoot();
    if (!root) return null;

    this.raycaster.setFromCamera(this.ndc, this.getCamera());
    const hits = this.raycaster.intersectObject(root, true);
    for (const hit of hits) {
      if (hit.object && hit.object.isMesh && hit.object.visible) {
        return hit;
      }
    }
    return null;
  }

  _handlePointerDown(event) {
    if (event.button !== 0) return;
    this.pointerDownPos.x = event.clientX;
    this.pointerDownPos.y = event.clientY;
  }

  _handlePointerMove(event) {
    // Only update hover cursor when not dragging
    if (event.buttons !== 0) {
      this.domElement.classList.remove('pointer-hover');
      return;
    }
    this._updateNDC(event);
    const hit = this._castRay();
    this.domElement.classList.toggle('pointer-hover', Boolean(hit));
  }

  _handlePointerUp(event) {
    if (event.button !== 0) return;

    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const dragDist = Math.hypot(dx, dy);

    // <5px Drag Guard: ignore pointer release if user was orbiting/panning camera
    if (dragDist >= DRAG_GUARD_PX) return;

    this._updateNDC(event);
    const hit = this._castRay();

    if (hit) {
      this.selectMesh(hit.object, hit.point);
    } else {
      this.clearSelection();
    }
  }

  selectMesh(mesh, hitPoint = null) {
    if (this.selectedMesh === mesh) return;
    this.clearSelection(false);

    this.selectedMesh = mesh;
    this._originalMaterial = mesh.material;

    if (Array.isArray(mesh.material)) {
      this._highlightMaterial = mesh.material.map((m) => this._makeHighlight(m));
    } else if (mesh.material) {
      this._highlightMaterial = this._makeHighlight(mesh.material);
    }

    if (this._highlightMaterial) {
      mesh.material = this._highlightMaterial;
    }

    if (this.onSelect) {
      this.onSelect({
        mesh,
        hitPoint,
        materialName: Array.isArray(this._originalMaterial)
          ? this._originalMaterial[0]?.name || 'MultiMaterial'
          : this._originalMaterial?.name || 'Standard PBR',
      });
    }
  }

  _makeHighlight(mat) {
    const cloned = mat.clone();
    if ('emissive' in cloned) {
      cloned.emissive.setHex(0xf97316);
      cloned.emissiveIntensity = 0.45;
    }
    return cloned;
  }

  clearSelection(notify = true) {
    if (this.selectedMesh && this._originalMaterial) {
      this.selectedMesh.material = this._originalMaterial;
    }
    if (Array.isArray(this._highlightMaterial)) {
      this._highlightMaterial.forEach((m) => m.dispose());
    } else if (this._highlightMaterial) {
      this._highlightMaterial.dispose();
    }

    this.selectedMesh = null;
    this._originalMaterial = null;
    this._highlightMaterial = null;

    if (notify && this.onSelect) {
      this.onSelect(null);
    }
  }

  dispose() {
    this.clearSelection(false);
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.domElement.removeEventListener('pointerup', this._onPointerUp);
    this.domElement.removeEventListener('pointermove', this._onPointerMove);
  }
}
