import * as THREE from 'three';

/**
 * Projects 3D world-space landmark anchors onto 2D viewport screen space via Vector3.project(camera)
 * to render interactive HTML telemetry tags pinned to the TGGS Campus building.
 */
export class SpatialLabelsManager {
  constructor(containerEl, onLabelClick) {
    this.containerEl = containerEl;
    this.onLabelClick = onLabelClick;
    this.visible = true;
    this.items = new Map();
    this._projected = new THREE.Vector3();
  }

  addLabel({ id, title, meta = '', dotClass = '', worldPos, facingNormal = null, focusKey }) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'spatial-label';
    el.dataset.labelId = id;
    el.innerHTML = `
      <div class="spatial-label-card">
        <span class="spatial-label-dot ${dotClass}"></span>
        <span class="spatial-label-title">${title}</span>
        ${meta ? `<span class="spatial-label-meta">${meta}</span>` : ''}
      </div>
      <div class="spatial-label-stem"></div>
    `;

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.onLabelClick && focusKey) {
        this.onLabelClick(focusKey);
      }
    });

    this.containerEl.appendChild(el);
    this.items.set(id, {
      el,
      dotEl: el.querySelector('.spatial-label-dot'),
      metaEl: el.querySelector('.spatial-label-meta'),
      worldPos: worldPos.clone(),
      facingNormal: facingNormal ? facingNormal.clone().normalize() : null,
    });
  }

  updateLabelMeta(id, metaText, dotClass = null) {
    const item = this.items.get(id);
    if (!item) return;
    if (item.metaEl) {
      item.metaEl.textContent = metaText;
    }
    if (dotClass !== null && item.dotEl) {
      item.dotEl.className = `spatial-label-dot ${dotClass}`.trim();
    }
  }

  setVisible(flag) {
    this.visible = flag;
    this.containerEl.classList.toggle('labels-hidden', !flag);
  }

  update(camera, viewportWidth, viewportHeight) {
    if (!this.visible) return;
    const toCam = new THREE.Vector3();

    for (const item of this.items.values()) {
      this._projected.copy(item.worldPos).project(camera);

      // Hide labels clipped behind camera near/far planes
      if (this._projected.z > 1 || this._projected.z < -1) {
        item.el.style.display = 'none';
        continue;
      }

      const x = (this._projected.x * 0.5 + 0.5) * viewportWidth;
      const y = (-this._projected.y * 0.5 + 0.5) * viewportHeight;

      // Avoid clipping under top HUD bar (y < 96) or outside viewport bounds
      const outOfBounds = x < -80 || x > viewportWidth + 80 || y < 92 || y > viewportHeight + 40;
      if (outOfBounds) {
        item.el.style.display = 'none';
        continue;
      }

      // Softly fade labels mounted on the opposite side of the building so they don't stack
      if (item.facingNormal) {
        toCam.subVectors(camera.position, item.worldPos).normalize();
        const dot = toCam.dot(item.facingNormal);
        item.el.classList.toggle('back-facing', dot < -0.08);
      } else {
        item.el.classList.remove('back-facing');
      }

      item.el.style.display = 'flex';
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  dispose() {
    this.containerEl.innerHTML = '';
    this.items.clear();
  }
}
