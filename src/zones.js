/**
 * Bilingual (EN + TH) zone classifier and metadata for KMUTNB TGGS Campus 3D model.
 * Maps raw Blender object names from TGGS_Campus_3D.blend into meaningful Digital Twin zones.
 */

const ZONE_RULES = [
  {
    match: ['rooftop_hvac', 'hvac', 'fan_blade', 'chiller'],
    zone: 'Rooftop Mechanical • ระบบปรับอากาศดาดฟ้า',
    title: 'Rooftop HVAC Chiller & Fan',
    subtitle: 'ชุดระบายอากาศและพัดลมคูลลิ่งบนดาดฟ้า',
    status: 'Active • Telemetry Linked',
    description:
      'ชุดพัดลมระบายอากาศบนดาดฟ้าตึก TGGS ขับเคลื่อนด้วย THREE.Group Pivot รอบแกน Y ความเร็วรอบและสีสถานะปรับตามโหลดอุณหภูมิแบบเรียลไทม์',
  },
  {
    match: ['main glazed doors', 'door centre stile'],
    zone: 'Main Entrance • ประตูทางเข้าหลัก',
    title: 'Main Glazed Entrance Doors',
    subtitle: 'ประตูกระจกทางเข้าหลัก (บานพับ THREE.Group)',
    status: 'Articulated • Hinge Pivot',
    description:
      'ประตูทางเข้าหลักด้านล็อบบี้ของอาคาร TGGS เชื่อมต่อกับจุดหมุนบานพับ (THREE.Group) ที่ขอบวงกบ สามารถสั่งเปิด-ปิดได้จากแผงควบคุม',
  },
  {
    match: ['rocker coffee', 'coffee shop'],
    zone: 'Campus Cafe • โซนร้านกาแฟ',
    title: 'Rocker Coffee Station',
    subtitle: 'ร้านกาแฟหน้าอาคาร TGGS',
    status: 'Open • Ground Floor',
    description:
      'จุดพักผ่อนและร้านกาแฟ Rocker Coffee บริเวณด้านหน้าชั้นล่างของอาคาร TGGS ใกล้ล็อบบี้และบันไดทางเข้าหลัก',
  },
  {
    match: ['road-side tggs', 'road-side university', 'road-side graduate', 'short-end tggs', 'short-end degree', 'short-end school'],
    zone: 'Building Facade Signage • ป้ายอาคาร',
    title: 'TGGS KMUTNB Facade Signage',
    subtitle: 'ป้ายชื่ออาคารและมหาวิทยาลัย',
    status: 'Nominal • Landmark',
    description:
      'ป้ายเอกลักษณ์สีส้ม TGGS (The Sirindhorn International Thai-German Graduate School of Engineering) และชื่อ มจพ. ด้านติดถนนและด้านข้างอาคาร',
  },
  {
    match: ['entrance canopy', 'canopy soffit', 'round entrance column', 'broad entrance stair', 'accessibility ramp', 'raised accessibility', 'ramp handrail', 'ramp rail', 'side stair', 'stair baluster'],
    zone: 'Entrance Plaza • ทางเข้าและทางลาด',
    title: 'Entrance Canopy & Accessibility',
    subtitle: 'กันสาด บันไดหน้าตึก และทางลาดผู้พิการ',
    status: 'Accessible • Operational',
    description:
      'โถงทางเข้าหน้าอาคารพร้อมกันสาดขนาดใหญ่ บันไดหน้าตึก และทางลาดรองรับ Universal Design เชื่อมสู่ชั้นล็อบบี้',
  },
  {
    match: ['lobby glass', 'lobby mullion', 'glass block'],
    zone: 'Ground Lobby • โถงล็อบบี้ชั้น 1',
    title: 'Ground Floor Glazed Lobby',
    subtitle: 'ผนังกระจกโถงต้อนรับชั้นล่าง',
    status: 'Climate Controlled • 24°C',
    description:
      'ผนังกระจกโถงล็อบบี้ชั้นล่างเปิดรับแสงธรรมชาติในเวลากลางวัน และส่องสว่างด้วยไฟภายในอาคารเมื่อสลับเป็นโหมดกลางคืน (Night)',
  },
  {
    match: ['large flat roof', 'roof rim', 'roof dark reveal'],
    zone: 'Rooftop Deck • ดาดฟ้าอาคาร',
    title: 'TGGS Flat Roof Deck',
    subtitle: 'โครงสร้างหลังคาและขอบดาดฟ้า',
    status: 'Structural • Clear',
    description:
      'หลังคาเรียบขนาดใหญ่ของอาคาร TGGS รองรับระบบงานระบบวิศวกรรมอาคาร (MEP) และชุด Rooftop HVAC Fan Unit',
  },
  {
    match: [
      'main academic volume',
      'ground level plinth',
      'facade glazing',
      'window mullion',
      'end mullion',
      'sunshade',
      'ventilation screen',
      'screen horizontal louvre',
      'cladding',
      'floor',
      'wall',
    ],
    zone: 'Academic Building • อาคารเรียนและวิจัย',
    title: 'TGGS Main Academic Building',
    subtitle: 'ตัวอาคารหลัก กระจกฟาซาด และแผงบังแดด',
    status: 'Operational • 10 Floors',
    description:
      'อาคารเรียนและห้องปฏิบัติการวิจัยวิศวกรรมไทย-เยอรมัน (TGGS) มจพ. พร้อมกระจกฟาซาด แผงกันแดด (Sunshades) และแผงระบายอากาศแนวตั้ง',
  },
  {
    match: ['street lamp'],
    zone: 'Campus Lighting • ระบบไฟส่องสว่าง',
    title: 'Campus Street Lamp',
    subtitle: 'เสาไฟส่องสว่างริมถนนและลานจอดรถ',
    status: 'Auto Dusk-to-Dawn',
    description:
      'เสาไฟส่องสว่างรอบอาคาร TGGS ที่จะเปิดไฟ PointLight อัตโนมัติเมื่อเปลี่ยนบรรยากาศเป็นช่วงเย็น (Sunset) และกลางคืน (Night)',
  },
  {
    match: ['parking bay', 'adjacent street', 'campus access lane', 'campus forecourt', 'pavement', 'curb', 'traffic cone', 'cone base', 'directional sign', 'direction sign', 'direction arrow', 'fence'],
    zone: 'Campus Grounds • ถนนและลานจอดรถ',
    title: 'Campus Forecourt & Roadway',
    subtitle: 'ลานหน้าอาคาร ช่องจอดรถ และถนนด้านหน้า',
    status: 'Clear • Open Access',
    description:
      'พื้นที่ถนนด้านหน้า ช่องจอดรถ แนวขอบทางขาว-แดง และป้ายบอกทางโดยรอบพื้นที่อาคาร TGGS ภายใน มจพ.',
  },
  {
    match: ['tree', 'palm', 'hedge', 'shrub', 'flowering', 'planter', 'planting verge'],
    zone: 'Landscape • พื้นที่สีเขียวและภูมิทัศน์',
    title: 'Campus Landscape & Trees',
    subtitle: 'ต้นไม้ ปาล์ม พุ่มไม้ดอก และกระบะปลูกต้นไม้',
    status: 'Healthy • Green Zone',
    description:
      'แนวต้นไม้ ต้นปาล์ม และพุ่มไม้ดอกสีเหลืองรอบอาคาร TGGS ช่วยให้ร่มเงาและเพิ่มความสมจริงให้สภาพแวดล้อม 3D',
  },
];

export function classifyBuildingPart(meshName = '') {
  const normalized = meshName.toLowerCase().replace(/[_·.-]+/g, ' ');

  for (const rule of ZONE_RULES) {
    const matched = rule.match.some((keyword) => {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}`, 'i');
      return regex.test(normalized);
    });
    if (matched) {
      return {
        zone: rule.zone,
        title: rule.title,
        subtitle: rule.subtitle,
        status: rule.status,
        description: rule.description,
      };
    }
  }

  return {
    zone: 'TGGS Campus • องค์ประกอบอาคาร',
    title: meshName || 'Architectural Element',
    subtitle: 'ชิ้นส่วนโครงสร้างภายในโมเดล TGGS',
    status: 'Inspected',
    description:
      'ชิ้นส่วนสถาปัตยกรรมและสภาพแวดล้อมที่โหลดจากไฟล์โมเดล TGGS_Campus_3D.glb ผ่านการ Calibrate ด้วย Box3',
  };
}
