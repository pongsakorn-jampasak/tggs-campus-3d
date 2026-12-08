import * as THREE from 'three';

/**
 * Compact architectural Rooftop HVAC Chiller & Exhaust Fan Unit.
 * Demonstrates explicit THREE.Group joint rotation around the vertical Y-axis
 * driven by simulated Digital Twin telemetry (Temperature / RPM / Status color).
 */
export function createRooftopHvacUnit(roofBox) {
  const roofSize = roofBox.getSize(new THREE.Vector3());
  const roofCenter = roofBox.getCenter(new THREE.Vector3());

  const unitWidth = Math.max(roofSize.x * 0.16, 0.11);
  const unitDepth = Math.max(roofSize.z * 0.24, 0.09);
  const unitHeight = Math.max(unitDepth * 0.42, 0.042);

  const root = new THREE.Group();
  root.name = 'Rooftop_HVAC_Unit';
  root.position.set(
    roofCenter.x - roofSize.x * 0.16,
    roofBox.max.y,
    roofCenter.z
  );

  // Materials
  const housingMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.45,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.5,
    metalness: 0.55,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.28,
    metalness: 0.72,
  });
  const statusRingMat = new THREE.MeshStandardMaterial({
    color: '#14b8a6',
    emissive: '#14b8a6',
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.1,
  });

  // 1. Concrete Mounting Skid
  const skid = new THREE.Mesh(
    new THREE.BoxGeometry(unitWidth * 1.12, unitHeight * 0.18, unitDepth * 1.12),
    trimMat
  );
  skid.name = 'Rooftop_HVAC_Skid';
  skid.position.y = unitHeight * 0.09;
  skid.castShadow = true;
  skid.receiveShadow = true;
  root.add(skid);

  // 2. Main Chiller Cabinet
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(unitWidth, unitHeight * 0.75, unitDepth),
    housingMat
  );
  cabinet.name = 'Rooftop_HVAC_Housing';
  cabinet.position.y = unitHeight * 0.18 + unitHeight * 0.375;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  root.add(cabinet);

  // 3. Circular Fan Shroud on top
  const shroudRadius = Math.min(unitWidth, unitDepth) * 0.36;
  const shroudHeight = unitHeight * 0.26;
  const shroudTopY = unitHeight * 0.93;

  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(shroudRadius, shroudRadius * 1.06, shroudHeight, 28, 1, true),
    trimMat
  );
  shroud.name = 'Rooftop_HVAC_Fan_Shroud';
  shroud.position.y = shroudTopY + shroudHeight * 0.5;
  shroud.castShadow = true;
  shroud.receiveShadow = true;
  root.add(shroud);

  // Dark inner recess inside fan shroud
  const recess = new THREE.Mesh(
    new THREE.CylinderGeometry(shroudRadius * 0.96, shroudRadius * 0.96, 0.002, 24),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 })
  );
  recess.name = 'Rooftop_HVAC_Intake';
  recess.position.y = shroudTopY + 0.002;
  root.add(recess);

  // 4. Glowing Telemetry Status Ring around Shroud Rim
  const statusRing = new THREE.Mesh(
    new THREE.TorusGeometry(shroudRadius * 1.03, shroudRadius * 0.06, 12, 36),
    statusRingMat
  );
  statusRing.name = 'Rooftop_HVAC_Status_Ring';
  statusRing.rotation.x = Math.PI / 2;
  statusRing.position.y = shroudTopY + shroudHeight;
  root.add(statusRing);

  // 5. Articulated Fan Rotor Pivot (THREE.Group rotating cleanly around Y-axis)
  const fanPivot = new THREE.Group();
  fanPivot.name = 'Rooftop_HVAC_Fan_Pivot';
  fanPivot.position.y = shroudTopY + shroudHeight * 0.62;
  root.add(fanPivot);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(shroudRadius * 0.2, shroudRadius * 0.22, shroudHeight * 0.45, 16),
    trimMat
  );
  hub.name = 'Rooftop_HVAC_Fan_Hub';
  hub.castShadow = true;
  fanPivot.add(hub);

  const bladeCount = 6;
  const bladeLen = shroudRadius * 0.78;
  const bladeGeo = new THREE.BoxGeometry(bladeLen, shroudHeight * 0.1, shroudRadius * 0.2);

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const bladeAnchor = new THREE.Group();
    bladeAnchor.rotation.y = angle;

    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.name = `Rooftop_HVAC_Fan_Blade_0${i + 1}`;
    blade.position.x = shroudRadius * 0.15 + bladeLen * 0.48;
    blade.rotation.x = 0.28; // aerodynamic pitch
    blade.castShadow = true;
    bladeAnchor.add(blade);
    fanPivot.add(bladeAnchor);
  }

  let currentTemp = 42;
  let angularSpeed = 4.0;

  function setTelemetryTemp(tempC) {
    currentTemp = tempC;
    // Map 25°C..95°C -> 2.2..16.5 rad/s and 720..2900 RPM
    const norm = THREE.MathUtils.clamp((tempC - 25) / 70, 0, 1);
    angularSpeed = 2.2 + norm * 14.3;
    const rpm = Math.round(720 + norm * 2180);

    let level = 'nominal';
    let colorHex = 0x14b8a6;
    if (tempC >= 80) {
      level = 'critical';
      colorHex = 0xef4444;
    } else if (tempC >= 65) {
      level = 'warning';
      colorHex = 0xf59e0b;
    }

    statusRingMat.color.setHex(colorHex);
    statusRingMat.emissive.setHex(colorHex);
    statusRingMat.emissiveIntensity = level === 'critical' ? 2.2 : 1.4;

    return { tempC, rpm, level };
  }

  function update(dt) {
    fanPivot.rotation.y += angularSpeed * dt;
  }

  function getAnchorWorldPosition(target = new THREE.Vector3()) {
    root.updateMatrixWorld(true);
    return target.set(
      root.position.x,
      root.position.y + shroudTopY + shroudHeight + 0.04,
      root.position.z
    );
  }

  setTelemetryTemp(currentTemp);

  return {
    group: root,
    fanPivot,
    setTelemetryTemp,
    update,
    getAnchorWorldPosition,
  };
}
