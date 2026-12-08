import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TIME_PRESETS = {
  day: {
    skyTop: new THREE.Color('#3b82f6'),
    skyHorizon: new THREE.Color('#dbeafe'),
    fogColor: new THREE.Color('#cfe2f7'),
    fogDensity: 0.085,
    sunColor: new THREE.Color('#fff7e8'),
    sunIntensity: 2.6,
    sunPos: new THREE.Vector3(2.8, 3.8, 2.4),
    hemiSky: new THREE.Color('#bae6fd'),
    hemiGround: new THREE.Color('#475569'),
    hemiIntensity: 0.85,
    envIntensity: 0.72,
    exposure: 1.05,
    apronColor: new THREE.Color('#94a3b8'),
    lampIntensity: 0.0,
    lobbyEmissive: 0.0,
  },
  sunset: {
    skyTop: new THREE.Color('#1e1b4b'),
    skyHorizon: new THREE.Color('#fb923c'),
    fogColor: new THREE.Color('#7c4a46'),
    fogDensity: 0.1,
    sunColor: new THREE.Color('#ff9d5c'),
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(-3.6, 1.35, 2.2),
    hemiSky: new THREE.Color('#fdba74'),
    hemiGround: new THREE.Color('#312e81'),
    hemiIntensity: 0.65,
    envIntensity: 0.48,
    exposure: 1.0,
    apronColor: new THREE.Color('#475569'),
    lampIntensity: 0.35,
    lobbyEmissive: 0.28,
  },
  night: {
    skyTop: new THREE.Color('#020617'),
    skyHorizon: new THREE.Color('#0f172a'),
    fogColor: new THREE.Color('#0b1222'),
    fogDensity: 0.115,
    sunColor: new THREE.Color('#93c5fd'),
    sunIntensity: 0.55,
    sunPos: new THREE.Vector3(-2.0, 3.2, -2.5),
    hemiSky: new THREE.Color('#334155'),
    hemiGround: new THREE.Color('#0f172a'),
    hemiIntensity: 0.35,
    envIntensity: 0.24,
    exposure: 1.08,
    apronColor: new THREE.Color('#1e293b'),
    lampIntensity: 1.15,
    lobbyEmissive: 0.65,
  },
};

export class LightingSystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.currentMode = 'day';
    this.streetLampLights = [];
    this.lobbyLight = null;
    this.lobbyMeshes = [];
    this.lampHeadMeshes = [];
    this._clonedNightMaterials = [];

    // 1. RoomEnvironment IBL via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 2. Gradient Sky Dome
    this.skyUniforms = {
      topColor: { value: TIME_PRESETS.day.skyTop.clone() },
      bottomColor: { value: TIME_PRESETS.day.skyHorizon.clone() },
      offset: { value: 0.12 },
      exponent: { value: 0.65 },
    };
    const skyGeo = new THREE.SphereGeometry(22, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos + vec3(0.0, offset, 0.0)).y;
          float t = pow(max(h, 0.0), exponent);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.name = '__sky_dome__';
    scene.add(this.skyDome);

    // 3. Soft Atmospheric Fog
    scene.fog = new THREE.FogExp2(TIME_PRESETS.day.fogColor.getHex(), TIME_PRESETS.day.fogDensity);

    // 4. Hemisphere Fill Light
    this.hemiLight = new THREE.HemisphereLight(
      TIME_PRESETS.day.hemiSky,
      TIME_PRESETS.day.hemiGround,
      TIME_PRESETS.day.hemiIntensity
    );
    scene.add(this.hemiLight);

    // 5. Primary Sun / Moon Directional Light with Tight Shadow Frustum & Acne Bias
    this.sunLight = new THREE.DirectionalLight(
      TIME_PRESETS.day.sunColor,
      TIME_PRESETS.day.sunIntensity
    );
    this.sunLight.position.copy(TIME_PRESETS.day.sunPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 12;
    const d = 1.65;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.003;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 6. Ground Apron Plane (blends campus edge smoothly with horizon)
    const apronGeo = new THREE.CircleGeometry(18, 64);
    apronGeo.rotateX(-Math.PI / 2);
    this.apronMat = new THREE.MeshStandardMaterial({
      color: TIME_PRESETS.day.apronColor,
      roughness: 0.92,
      metalness: 0.04,
    });
    this.groundApron = new THREE.Mesh(apronGeo, this.apronMat);
    this.groundApron.name = '__ground_apron__';
    this.groundApron.position.y = -0.001;
    this.groundApron.receiveShadow = true;
    scene.add(this.groundApron);

    this.applyPreset('day');
  }

  /**
   * Attach real night-time PointLights to calibrated Street Lamp Heads & Lobby Entrance.
   */
  bindCampusLights({ lampPositions = [], lampMeshes = [], lobbyCenter = null, lobbyMeshes = [], apronY = 0 }) {
    this.groundApron.position.y = apronY;

    // Street lamp point lights
    for (const pos of lampPositions) {
      const pt = new THREE.PointLight('#ffd699', 0, 1.05, 2);
      pt.position.set(pos.x, pos.y - 0.015, pos.z);
      this.scene.add(pt);
      this.streetLampLights.push(pt);
    }

    // Warm lobby glow light
    if (lobbyCenter) {
      this.lobbyLight = new THREE.PointLight('#ffdfba', 0, 0.85, 2);
      this.lobbyLight.position.set(lobbyCenter.x, lobbyCenter.y + 0.02, lobbyCenter.z - 0.03);
      this.scene.add(this.lobbyLight);
    }

    // Clone materials for emissive night glow on lamp heads & lobby glass without mutating other meshes
    const uniqueLobbyMat = new Map();
    for (const m of lobbyMeshes) {
      if (!m.material || Array.isArray(m.material)) continue;
      if (!uniqueLobbyMat.has(m.material)) {
        const cloned = m.material.clone();
        uniqueLobbyMat.set(m.material, cloned);
        this._clonedNightMaterials.push(cloned);
      }
      m.material = uniqueLobbyMat.get(m.material);
      this.lobbyMeshes.push(m);
    }

    const uniqueLampMat = new Map();
    for (const m of lampMeshes) {
      if (!m.material || Array.isArray(m.material)) continue;
      if (!uniqueLampMat.has(m.material)) {
        const cloned = m.material.clone();
        uniqueLampMat.set(m.material, cloned);
        this._clonedNightMaterials.push(cloned);
      }
      m.material = uniqueLampMat.get(m.material);
      this.lampHeadMeshes.push(m);
    }

    this.applyPreset(this.currentMode);
  }

  applyPreset(mode) {
    const preset = TIME_PRESETS[mode] || TIME_PRESETS.day;
    this.currentMode = mode;

    this.skyUniforms.topColor.value.copy(preset.skyTop);
    this.skyUniforms.bottomColor.value.copy(preset.skyHorizon);

    if (this.scene.fog) {
      this.scene.fog.color.copy(preset.fogColor);
      this.scene.fog.density = preset.fogDensity;
    }

    this.sunLight.color.copy(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.copy(preset.sunPos);

    this.hemiLight.color.copy(preset.hemiSky);
    this.hemiLight.groundColor.copy(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.scene.environmentIntensity = preset.envIntensity;
    this.renderer.toneMappingExposure = preset.exposure;
    this.apronMat.color.copy(preset.apronColor);

    for (const pt of this.streetLampLights) {
      pt.intensity = preset.lampIntensity;
    }
    if (this.lobbyLight) {
      this.lobbyLight.intensity = preset.lampIntensity * 0.75;
    }

    for (const m of this.lobbyMeshes) {
      if (m.material && 'emissive' in m.material) {
        m.material.emissive.setHex(0xffc982);
        m.material.emissiveIntensity = preset.lobbyEmissive;
      }
    }
    for (const m of this.lampHeadMeshes) {
      if (m.material && 'emissive' in m.material) {
        m.material.emissive.setHex(0xffe0a3);
        m.material.emissiveIntensity = preset.lampIntensity > 0 ? 1.8 : 0.0;
      }
    }
  }

  dispose() {
    this.envRenderTarget?.dispose();
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    this.groundApron.geometry.dispose();
    this.apronMat.dispose();
    for (const mat of this._clonedNightMaterials) {
      mat.dispose();
    }
  }
}
