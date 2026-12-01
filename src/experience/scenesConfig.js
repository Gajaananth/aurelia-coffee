import * as THREE from 'three';

export const SCENES = [
  {
    id: 'home',
    number: '01',
    shortLabel: 'Arrival',
    range: [0.0, 0.18],
    eyebrow: 'Premium coffee experience',
    title: 'A little moment.',
    emphasis: 'A lot of magic.',
    copy: 'Exceptional coffee. Crafted with passion, served with love.',
    fallbackImage: 'photo-1511920170033-f8396924c348',
    fallbackAlt: 'Espresso machine and glass cup on marble plinth',
  },
  {
    id: 'grinding',
    number: '02',
    shortLabel: 'Grind',
    range: [0.18, 0.34],
    eyebrow: 'Scene 02 · Coffee Bean Grinding',
    title: 'Ground fresh.',
    emphasis: 'Crafted with precision.',
    copy: 'Roasted Arabica beans spiral through conical steel burrs, cascading into the open basket as aromatic, velvet-fine coffee powder.',
    fallbackImage: 'photo-1442512595331-e89e73853f31',
    fallbackAlt: 'Roasted coffee beans freshly ground into fine powder',
  },
  {
    id: 'preparation',
    number: '03',
    shortLabel: 'Tamp & Lock',
    range: [0.34, 0.5],
    eyebrow: 'Scene 03 · Coffee Preparation',
    title: 'Measured, leveled,',
    emphasis: 'and locked in.',
    copy: 'Fresh grounds settle evenly inside the portafilter before calibrated steel tamps the puck flat and locks it into the group head.',
    fallbackImage: 'photo-1495474472287-4d71bcdd2085',
    fallbackAlt: 'Coffee grounds tamped inside the portafilter',
  },
  {
    id: 'collection',
    number: '04',
    shortLabel: 'Extract',
    range: [0.5, 0.68],
    eyebrow: 'Scene 04 · Espresso Extraction',
    title: 'Extracted',
    emphasis: 'to perfection.',
    copy: 'Twin ribbons of rich golden espresso pour into crystal-clear glass, building syrupy depth and a luminous hazelnut crema.',
    fallbackImage: 'photo-1510707577719-ae7c14805e3a',
    fallbackAlt: 'Golden espresso extracting into a clear glass cup',
  },
  {
    id: 'story',
    number: '05',
    shortLabel: 'Pour',
    range: [0.68, 0.86],
    eyebrow: 'Scene 05 · Milk Steaming & Pouring',
    title: 'Silky milk.',
    emphasis: 'Beautifully balanced.',
    copy: 'Polished steel pours velvety steamed microfoam through the crema, marbling ivory ribbons across deep roasted espresso.',
    fallbackImage: 'photo-1461023058943-07fcbe16d735',
    fallbackAlt: 'Steamed milk swirling into espresso inside a glass cup',
  },
  {
    id: 'contact',
    number: '06',
    shortLabel: 'Serve',
    range: [0.86, 1.0],
    eyebrow: 'Scene 06 · Final Presentation',
    title: 'Made for the',
    emphasis: 'moments that matter.',
    copy: 'A feathered rosetta crown on warm marbled espresso—framed on honed marble and ready to be enjoyed.',
    ctaLabel: 'Find your coffee',
    ctaHref: '#collection',
    fallbackImage: 'photo-1509042239860-f550ce710b93',
    fallbackAlt: 'Finished latte art cup in warm morning light',
  },
];

// Centered subject-space knots; responsive framing offsets are applied dynamically in CameraRig
const CAMERA_KNOTS = [
  // Scene 01: Dramatic tight commercial composition showing overhead chrome spouts, milk pour, glass swirls & marble plinth
  { t: 0.0, pos: [0.38, 0.56, 1.56], target: [0.02, 0.34, 0.44], fov: 36 },
  { t: 0.16, pos: [0.95, 0.88, 2.05], target: [0.12, 0.44, 0.32], fov: 36 },
  // Scene 02: Elevated close-up angled down into grinder chute & open portafilter powder mound
  { t: 0.24, pos: [1.62, 1.15, 1.48], target: [1.14, 0.54, 0.22], fov: 34 },
  { t: 0.34, pos: [1.46, 0.92, 1.24], target: [1.14, 0.44, 0.24], fov: 32 },
  // Scene 03: Tight view of coffee powder tamping & portafilter travel into group head
  { t: 0.42, pos: [1.18, 0.86, 1.32], target: [0.82, 0.48, 0.3], fov: 32 },
  { t: 0.5, pos: [0.34, 0.62, 1.48], target: [0.0, 0.44, 0.46], fov: 31 },
  // Scene 04: Macro view of clear glass cup + twin golden espresso streams + visible internal liquid
  { t: 0.59, pos: [-0.14, 0.46, 1.28], target: [0.0, 0.29, 0.46], fov: 31 },
  { t: 0.68, pos: [-0.36, 0.54, 1.34], target: [0.02, 0.31, 0.46], fov: 32 },
  // Scene 05: Elevated 3/4 view framing pitcher spout + milk stream + glass wall swirls + rosetta
  { t: 0.78, pos: [-0.24, 0.72, 1.28], target: [0.02, 0.28, 0.46], fov: 32 },
  { t: 0.86, pos: [0.18, 0.66, 1.38], target: [0.02, 0.28, 0.46], fov: 33 },
  // Scene 06: Poised commercial hero composition presenting complete rosetta cup on marble plinth
  { t: 1.0, pos: [0.46, 0.58, 1.62], target: [0.02, 0.32, 0.44], fov: 36 },
];

const posCurve = new THREE.CatmullRomCurve3(
  CAMERA_KNOTS.map((k) => new THREE.Vector3(...k.pos)),
  false,
  'catmullrom',
  0.35,
);

const targetCurve = new THREE.CatmullRomCurve3(
  CAMERA_KNOTS.map((k) => new THREE.Vector3(...k.target)),
  false,
  'catmullrom',
  0.35,
);

export function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function rangeProgress(progress, start, end) {
  return clamp01((progress - start) / (end - start));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function getActiveSceneIndex(progress) {
  const p = clamp01(progress);
  for (let i = 0; i < SCENES.length; i += 1) {
    const [start, end] = SCENES[i].range;
    if (p >= start && (p < end || i === SCENES.length - 1)) {
      return i;
    }
  }
  return 0;
}

function mapProgressToCurveU(p) {
  const count = CAMERA_KNOTS.length - 1;
  for (let i = 0; i < count; i += 1) {
    const k0 = CAMERA_KNOTS[i];
    const k1 = CAMERA_KNOTS[i + 1];
    if (p >= k0.t && p <= k1.t) {
      const local = (p - k0.t) / (k1.t - k0.t || 1);
      return (i + local) / count;
    }
  }
  return 1;
}

export function sampleCameraPose(progress, outPos, outTarget) {
  const p = clamp01(progress);
  const u = mapProgressToCurveU(p);
  posCurve.getPointAt(u, outPos);
  targetCurve.getPointAt(u, outTarget);

  let fov = CAMERA_KNOTS[CAMERA_KNOTS.length - 1].fov;
  for (let i = 0; i < CAMERA_KNOTS.length - 1; i += 1) {
    const k0 = CAMERA_KNOTS[i];
    const k1 = CAMERA_KNOTS[i + 1];
    if (p >= k0.t && p <= k1.t) {
      const local = smoothstep(k0.t, k1.t, p);
      fov = lerp(k0.fov, k1.fov, local);
      break;
    }
  }

  return fov;
}

export function getDeviceTier() {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 700) return 'mobile';
  if (width <= 1024) return 'tablet';
  return 'desktop';
}
