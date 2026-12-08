# TGGS Campus 3D Digital Twin Viewport (KMUTNB)

> **Live Demo (เปิดดูได้ทันที):** https://pongsakorn-jampasak.github.io/tggs-campus-3d/  
> **Course:** `010123219 DIGITAL TWIN AND AI` — Week 03 Lab Assignment  
> **Stack:** Vite + Vanilla JavaScript + Three.js (`0.169.0`)  
> **3D Asset:** `TGGS_Campus_3D.blend` (Week 02) converted to Y-Up `public/models/tggs_campus.glb`

---

## Features Checklist (Lab 03 Requirements)

1. **Lighting & Renderer Setup**
   - `WebGLRenderer` configured with `THREE.SRGBColorSpace`, `THREE.ACESFilmicToneMapping`, `THREE.PCFSoftShadowMap`, pixel-ratio cap (`<= 2`), and responsive viewport resize.
   - Image-Based Lighting (IBL) via `RoomEnvironment` + `PMREMGenerator`.
   - Directional Sun/Moon shadow lighting with tuned `shadow.bias` (`-0.0004`) and `shadow.normalBias` (`0.003`) to prevent Shadow Acne, plus **Day / Sunset / Night** atmosphere modes (with automatic street lamp `PointLight` and lobby glow at night).

2. **`.glb` Loading, `Box3` Calibration & `THREE.Group` Pivots**
   - Loads `public/models/tggs_campus.glb` via `GLTFLoader`.
   - 3-step `Box3` calibration: centers X/Z at origin, grounds bottom (`min.y = 0`), uniformly scales the campus to fit `2.0m`, and enables `castShadow` & `receiveShadow` across all 916 meshes.
   - **Two articulated `THREE.Group` pivots**:
     - **Main Entrance Door Pivot**: Detaches `Main glazed doors` and re-parents it via `doorPivot.attach(doorMesh)` onto a `THREE.Group` located at the left door jamb edge (`Box3.min.x`), swinging cleanly around the vertical `Y` axis instead of the mesh center.
     - **Rooftop HVAC Fan Pivot**: Mounts a compact architectural HVAC chiller unit on `Large flat roof cap`, spinning 6 fan blades inside a `THREE.Group` rotor around the vertical `Y` axis with speed and glowing status ring driven by simulated temperature telemetry (`25°C–95°C`).

3. **Dual Camera, 3D Spatial UI & Lerp Focus**
   - Seamless toggle between **Perspective Orbit** and **Isometric Orthographic** (`45°` azimuth, `35.264°` elevation = `atan(1/√2)`).
   - **3D-Projected HTML Labels** (`worldPos.project(camera)`) pinned to key landmarks (`TGGS KMUTNB`, `Main Entrance`, `Rocker Coffee`, `Rooftop HVAC`), clickable to focus and toggleable on/off.
   - **Smooth `Vector3.lerp()` Focus** across 5 presets (`Overview`, `Main Entrance`, `Rocker Coffee`, `TGGS Signage`, `Rooftop HVAC`) with automatic tween cancellation when the user manually orbits (`controls.addEventListener('start', ...)`).

4. **Raycasting with `< 5px` Drag Guard**
   - Screen-to-NDC `THREE.Raycaster` picking with `< 5px` pointer movement threshold between `pointerdown` and `pointerup` so orbiting never triggers accidental selection.
   - Highlights the clicked building part non-destructively and displays bilingual (EN + TH) zone metadata in the Dark Glass Inspector card.

---

## Running Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

### Keyboard Shortcuts
- `1`–`5`: Lerp camera focus (`Overview`, `Main Entrance`, `Rocker Coffee`, `TGGS Signage`, `Rooftop HVAC`)
- `C`: Toggle `Perspective` / `Isometric` camera
- `D`: Open / Close Main Entrance Door pivot
- `L`: Show / Hide 3D Spatial Labels
- `H`: Hide / Show HUD panels

---

## Building & Hosting (GitHub Pages / Google Sites Embed)

```bash
npm run build
```

Because `vite.config.js` sets `base: './'`, the static output in `dist/` can be deployed directly to **GitHub Pages**, **Vercel**, or **Netlify**, and then embedded into **Google Sites** via `Insert → Embed → By URL` (full-page embed).

---

## AI Code Audit Notes (Lab 03 Req 4)

Key 3D engineering issues audited and fixed during development:

1. **Blender Text (`FONT`) Objects Missing in GLB Export**
   - *Issue:* `TGGS_Campus_3D.blend` stored 8 signage elements (`Road-side TGGS lettering`, `Rocker Coffee sign`, university title, etc.) as Blender `FONT` objects, which glTF exporters skip or drop if not converted.
   - *Fix:* Converted all `FONT` objects to `MESH` before exporting `tggs_campus.glb` with `export_yup=True` and `export_apply=True`.
2. **Shared Material Mutation Bug in Raycast Highlighting**
   - *Issue:* Naive raycasting code directly sets `hit.object.material.emissive.setHex(...)`. Because multiple meshes in the exported GLB share the same PBR material instance, clicking one window mullion or curb would highlight dozens of unrelated parts simultaneously.
   - *Fix:* Cloned the clicked mesh's material into a temporary highlight instance on select, restored the original material on deselect, and called `.dispose()` on the cloned highlight material to prevent GPU leaks.
3. **Depth Buffer Precision & Shadow Acne on Calibrated `2.0m` Scene**
   - *Issue:* Loose frustums (`near = 0.0001, far = 50000`) or uncalibrated directional shadow bounds cause Z-fighting on road markings/plinths and striping (Shadow Acne) on facades.
   - *Fix:* Kept a tight camera frustum (`near = 0.02, far = 40`), packed the `2048×2048` directional shadow camera tightly (`[-1.65, 1.65]`), tuned `shadow.bias = -0.0004` + `shadow.normalBias = 0.003`, and offset the surrounding ground apron slightly below `Adjacent street.min.y`.
4. **True Hinge Pivot Alignment (`Object3D.attach`)**
   - *Issue:* Rotating `Main glazed doors` directly rotates it around its geometric center, causing half the door to clip inside the lobby wall.
   - *Fix:* Computed the door's calibrated `Box3`, positioned a `THREE.Group` hinge at `(doorBox.min.x, center.y, center.z)`, and used `doorPivot.attach(doorMesh)` to preserve world transforms while swinging outward around the vertical `Y` axis.
5. **GPU Resource Disposal (`beforeunload`)**
   - *Issue:* Leaving `RoomEnvironment`, `PMREMGenerator` targets, geometries, textures, and cloned highlight materials undisposed causes WebGL context memory leaks.
   - *Fix:* Disposed intermediate `RoomEnvironment`/`PMREMGenerator` immediately after generating the IBL texture and added full recursive `.dispose()` cleanup on page unload.
6. **Raycast Zone Classification & Back-Facing Spatial Label Clutter**
   - *Issue:* Substring matching `"tree"` falsely matched `"Street facade glazing · floor 01"` as Landscape, and `<button>` spatial labels inherited default browser button borders while back-side labels stacked over the front facade.
   - *Fix:* Switched zone classification to word-boundary regex matching (`\bkeyword`) with explicit facade/glazing rules, reset native button chrome on `.spatial-label`, and added camera dot-product facing checks so back-side labels fade cleanly out of the way.
