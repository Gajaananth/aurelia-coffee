import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { lerp, smoothstep } from '../scenesConfig.js';

const LIQUID_WALL_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LIQUID_WALL_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  uniform float uProgress;
  uniform float uExtraction;
  uniform float uMilkBlend;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.08;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 deepEspresso  = vec3(0.11, 0.042, 0.018);
    vec3 roastedAmber  = vec3(0.58, 0.30, 0.13);
    vec3 goldenCrema   = vec3(0.84, 0.58, 0.33);
    vec3 silkyMilk     = vec3(0.985, 0.955, 0.91);

    float angle = vUv.x * 6.2831853;
    vec2 p = vec2(cos(angle) * 1.5, vUv.y * 2.4 + sin(angle) * 0.45);

    // Rich dark espresso body + golden crema rim
    float cremaBand = smoothstep(0.62, 0.98, vUv.y) * smoothstep(0.12, 0.85, uExtraction);
    float baseRipple = fbm(p * 2.2 + vec2(0.0, -uProgress * 2.5));
    vec3 col = mix(deepEspresso, roastedAmber, baseRipple * 0.7 * uExtraction);
    col = mix(col, goldenCrema, cremaBand * (0.68 + 0.32 * baseRipple));

    // High-contrast curling milk plumes visible through the clear glass wall
    vec2 warp = vec2(
      fbm(p * 1.85 + vec2(uMilkBlend * 1.6, 0.4)),
      fbm(p * 2.15 - vec2(0.7, uMilkBlend * 1.9))
    );
    float swirl = fbm(p * 2.2 + warp * 2.9 + vec2(0.0, uMilkBlend * 1.1));

    float creamPlume = smoothstep(0.32, 0.64, swirl) * smoothstep(0.04, 0.9, vUv.y + uMilkBlend * 0.25);
    float brightRibbon = smoothstep(0.49, 0.74, swirl);

    vec3 marbled = mix(col, mix(roastedAmber, silkyMilk, 0.88), creamPlume * uMilkBlend);
    marbled = mix(marbled, silkyMilk, brightRibbon * 0.85 * uMilkBlend);

    // Warm glass edge refraction rim
    float fresnel = pow(1.0 - abs(vNormal.z), 2.0);
    marbled = mix(marbled, goldenCrema * 0.85, fresnel * 0.28);

    gl_FragColor = vec4(marbled, 1.0);
  }
`;

function createMarbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8f3ec';
  ctx.fillRect(0, 0, 512, 512);

  for (let v = 0; v < 22; v += 1) {
    ctx.beginPath();
    let x = (v * 37) % 512;
    let y = (v * 53) % 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 14; s += 1) {
      x += Math.sin(v * 2.1 + s * 0.7) * 32 + 16;
      y += Math.cos(v * 1.3 + s * 0.6) * 24 + 12;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(155, 138, 124, 0.28)' : 'rgba(196, 182, 168, 0.18)';
    ctx.lineWidth = 1.4 + (v % 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds a sleek tapered fluid splash geometry along a CatmullRomCurve3
 * that pinches to sharp liquid tips at start & end and flattens gently like a fluid sheet.
 */
function createTaperedSplashGeometry(curve, maxRadius = 0.036, tubularSegs = 44, radialSegs = 14) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i += 1) {
    const u = i / tubularSegs;
    curve.getPointAt(u, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    // Taper smoothly to pointed tips at u=0 and u=1, swelling in the middle
    const taper = Math.sin(u * Math.PI);
    const wave = 0.78 + 0.22 * Math.sin(u * Math.PI * 3.0);
    const rN = maxRadius * taper * wave;
    const rB = maxRadius * 0.52 * taper * wave; // flattened ribbon cross-section

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = P.x + rN * cos * N.x + rB * sin * B.x;
      vertex.y = P.y + rN * cos * N.y + rB * sin * B.y;
      vertex.z = P.z + rN * cos * N.z + rB * sin * B.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(u, j / radialSegs);
    }
  }

  for (let j = 1; j <= tubularSegs; j += 1) {
    for (let i = 1; i <= radialSegs; i += 1) {
      const a = (radialSegs + 1) * (j - 1) + (i - 1);
      const b = (radialSegs + 1) * j + (i - 1);
      const c = (radialSegs + 1) * j + i;
      const d = (radialSegs + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function createBeanGeo() {
  const geo = new THREE.SphereGeometry(0.036, 18, 14);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    v.x *= 0.85;
    v.z *= 1.3;
    v.y *= 0.56;
    if (v.y < 0) {
      v.y *= 0.55;
      const crease = Math.exp(-(v.x * v.x) / 0.0001) * (1 - Math.abs(v.z) / 0.052);
      v.y += Math.max(0, crease) * 0.012;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const ACCENT_BEANS = [
  { pos: [-0.15, 0.014, 0.13], rot: [0.1, 0.7, 0.05], s: 1.05 },
  { pos: [0.17, 0.014, -0.11], rot: [-0.08, 2.2, 0.1], s: 1.0 },
  { pos: [-0.33, 0.28, 0.12], rot: [0.5, 0.4, 0.7], s: 1.15 },
  { pos: [-0.26, 0.42, -0.06], rot: [0.9, 1.2, 0.3], s: 0.92 },
  { pos: [-0.41, 0.12, 0.22], rot: [0.3, 2.1, -0.6], s: 1.08 },
  { pos: [0.32, 0.25, 0.14], rot: [0.4, 1.5, -0.4], s: 1.02 },
  { pos: [0.38, 0.1, -0.18], rot: [-0.5, 0.8, 0.5], s: 1.12 },
  { pos: [0.22, 0.46, 0.04], rot: [0.7, 2.4, 0.2], s: 0.88 },
];

const DROPLETS = [
  { pos: [-0.24, 0.31, 0.08], r: 0.014, type: 'caramel' },
  { pos: [-0.3, 0.19, 0.16], r: 0.01, type: 'caramel' },
  { pos: [0.24, 0.33, 0.1], r: 0.012, type: 'pearl' },
  { pos: [0.3, 0.16, 0.15], r: 0.015, type: 'caramel' },
  { pos: [0.15, 0.04, 0.22], r: 0.011, type: 'pearl' },
  { pos: [-0.16, 0.06, 0.21], r: 0.012, type: 'caramel' },
];

export default function GlassCoffeeCup({ position = [0, 0.108, 0.46], progressRef, deviceTier, children }) {
  const liquidVolumeRef = useRef();
  const splashGroupRef = useRef();
  const accentBeansRef = useRef();

  const {
    glassCupGeo,
    handleGeo,
    liquidWallGeo,
    marbleTex,
    liquidWallMat,
    espressoSplashMainGeo,
    espressoSplashHighGeo,
    milkSplashFrontGeo,
    milkSplashBackGeo,
    beanGeo,
  } = useMemo(() => {
    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.096, 0.018),
      new THREE.Vector2(0.12, 0.068),
      new THREE.Vector2(0.138, 0.155),
      new THREE.Vector2(0.143, 0.205),
      new THREE.Vector2(0.136, 0.212),
      new THREE.Vector2(0.128, 0.205),
      new THREE.Vector2(0.123, 0.152),
      new THREE.Vector2(0.106, 0.07),
      new THREE.Vector2(0.083, 0.028),
      new THREE.Vector2(0.0, 0.024),
    ];

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.134, 0.176, 0),
      new THREE.Vector3(0.19, 0.184, 0),
      new THREE.Vector3(0.21, 0.142, 0),
      new THREE.Vector3(0.188, 0.092, 0),
      new THREE.Vector3(0.115, 0.072, 0),
    ]);

    const wallGeo = new THREE.CylinderGeometry(0.125, 0.084, 1.0, 44, 1, true);
    wallGeo.translate(0, 0.5, 0);

    // Sweeping caramel-espresso splash wrapping around plinth & climbing behind cup left
    const eMainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.36, -0.08, 0.18),
      new THREE.Vector3(-0.27, 0.04, 0.14),
      new THREE.Vector3(-0.18, 0.16, -0.02),
      new THREE.Vector3(-0.28, 0.31, -0.1),
      new THREE.Vector3(-0.42, 0.42, -0.04),
    ]);

    // Secondary dramatic caramel splash curling around right side
    const eHighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, -0.09, -0.18),
      new THREE.Vector3(0.26, 0.02, -0.16),
      new THREE.Vector3(0.4, 0.18, -0.06),
      new THREE.Vector3(0.48, 0.34, 0.08),
    ]);

    // Silky ivory milk wave sweeping across plinth foreground-right
    const mFrontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, -0.1, 0.24),
      new THREE.Vector3(0.24, -0.04, 0.22),
      new THREE.Vector3(0.36, 0.05, 0.12),
      new THREE.Vector3(0.46, 0.14, -0.02),
    ]);

    // Delicate milk crest curling on bottom-left
    const mBackCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, -0.09, -0.02),
      new THREE.Vector3(-0.34, -0.03, 0.12),
      new THREE.Vector3(-0.22, -0.07, 0.25),
    ]);

    const mat = new THREE.ShaderMaterial({
      vertexShader: LIQUID_WALL_VERT,
      fragmentShader: LIQUID_WALL_FRAG,
      uniforms: {
        uProgress: { value: 0 },
        uExtraction: { value: 1 },
        uMilkBlend: { value: 1 },
      },
    });

    return {
      glassCupGeo: new THREE.LatheGeometry(cupPts, 52),
      handleGeo: new THREE.TubeGeometry(handleCurve, 28, 0.0125, 14, false),
      liquidWallGeo: wallGeo,
      marbleTex: createMarbleTexture(),
      liquidWallMat: mat,
      espressoSplashMainGeo: createTaperedSplashGeometry(eMainCurve, 0.044, 42, 14),
      espressoSplashHighGeo: createTaperedSplashGeometry(eHighCurve, 0.038, 36, 14),
      milkSplashFrontGeo: createTaperedSplashGeometry(mFrontCurve, 0.036, 36, 14),
      milkSplashBackGeo: createTaperedSplashGeometry(mBackCurve, 0.03, 28, 12),
      beanGeo: createBeanGeo(),
    };
  }, []);

  useEffect(() => {
    return () => {
      glassCupGeo.dispose();
      handleGeo.dispose();
      liquidWallGeo.dispose();
      marbleTex.dispose();
      liquidWallMat.dispose();
      espressoSplashMainGeo.dispose();
      espressoSplashHighGeo.dispose();
      milkSplashFrontGeo.dispose();
      milkSplashBackGeo.dispose();
      beanGeo.dispose();
    };
  }, [
    glassCupGeo,
    handleGeo,
    liquidWallGeo,
    marbleTex,
    liquidWallMat,
    espressoSplashMainGeo,
    espressoSplashHighGeo,
    milkSplashFrontGeo,
    milkSplashBackGeo,
    beanGeo,
  ]);

  useFrame(({ clock }) => {
    const p = progressRef.current;
    const t = clock.elapsedTime;

    // Scene 01 (0.00 -> 0.17) showcases the finished hero glass cup with full swirls & splashes!
    // Transitions cleanly to empty cup by 0.22 so Scene 04-06 fills live during extraction & pour.
    const heroShowcase = 1 - smoothstep(0.13, 0.21, p);
    const liveExtract = smoothstep(0.515, 0.675, p);
    const liveMilk = smoothstep(0.715, 0.855, p);

    const totalFill = Math.max(heroShowcase * 0.94, liveExtract * 0.45 + liveMilk * 0.5);
    const extractAmount = Math.max(heroShowcase, liveExtract);
    const milkAmount = Math.max(heroShowcase, smoothstep(0.715, 0.845, p));

    if (liquidVolumeRef.current) {
      liquidVolumeRef.current.visible = totalFill > 0.01;
      if (liquidVolumeRef.current.visible) {
        const height = lerp(0.025, 0.16, totalFill);
        const radiusRatio = lerp(0.72, 1.0, totalFill);
        liquidVolumeRef.current.scale.set(radiusRatio, height, radiusRatio);

        liquidWallMat.uniforms.uProgress.value = p;
        liquidWallMat.uniforms.uExtraction.value = extractAmount;
        liquidWallMat.uniforms.uMilkBlend.value = milkAmount;
      }
    }

    if (splashGroupRef.current) {
      const brewSplashes = smoothstep(0.54, 0.78, p);
      const splashScale = Math.max(heroShowcase, brewSplashes);
      splashGroupRef.current.visible = splashScale > 0.02;
      splashGroupRef.current.scale.setScalar(lerp(0.55, 1.0, splashScale));
      splashGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.04;
    }

    if (accentBeansRef.current) {
      accentBeansRef.current.visible = heroShowcase > 0.05 || p > 0.52;
      accentBeansRef.current.children.forEach((bean, idx) => {
        if (idx >= 2) {
          bean.position.y = ACCENT_BEANS[idx].pos[1] + Math.sin(t * 1.2 + idx * 1.3) * 0.012;
          bean.rotation.y = ACCENT_BEANS[idx].rot[1] + t * 0.22;
        }
      });
    }
  });

  const beanCount = deviceTier === 'mobile' ? 5 : ACCENT_BEANS.length;

  return (
    <group position={position}>
      {/* Tall Honed Carrara White Marble Cylindrical Pedestal */}
      <mesh position={[0, -0.056, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.245, 0.255, 0.112, 52]} />
        <meshPhysicalMaterial
          map={marbleTex}
          roughness={0.18}
          metalness={0.04}
          clearcoat={0.65}
          clearcoatRoughness={0.14}
        />
      </mesh>
      {/* Brushed Champagne-Brass Plinth Rim */}
      <mesh position={[0, -0.001, 0]}>
        <torusGeometry args={[0.245, 0.0035, 10, 52]} />
        <meshStandardMaterial color="#d0a070" roughness={0.22} metalness={0.86} />
      </mesh>

      {/* Internal Volumetric Espresso + Swirling Milk Body (visible through glass wall!) */}
      <mesh
        ref={liquidVolumeRef}
        geometry={liquidWallGeo}
        material={liquidWallMat}
        position={[0, 0.026, 0]}
        visible={false}
      />

      {/* Top Surface Liquid + Crema + Rosetta Art */}
      {children}

      {/* Crystal-Clear Glass Coffee Cup (depthWrite: false so liquid swirls shine clearly) */}
      <mesh geometry={glassCupGeo} castShadow renderOrder={2}>
        <meshPhysicalMaterial
          color="#ffffff"
          roughness={0.05}
          metalness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.22}
          ior={1.52}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={handleGeo} renderOrder={2}>
        <meshPhysicalMaterial
          color="#ffffff"
          roughness={0.05}
          metalness={0.04}
          clearcoat={1.0}
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>

      {/* Sculpted Tapered Espresso & Silky Milk Splash Ribbons + Droplets */}
      <group ref={splashGroupRef} position={[0, 0.02, 0]}>
        <mesh geometry={espressoSplashMainGeo} castShadow>
          <meshPhysicalMaterial color="#683116" roughness={0.1} clearcoat={0.95} clearcoatRoughness={0.06} />
        </mesh>
        <mesh geometry={espressoSplashHighGeo} castShadow>
          <meshPhysicalMaterial color="#7d3d1c" roughness={0.12} clearcoat={0.92} clearcoatRoughness={0.07} />
        </mesh>
        <mesh geometry={milkSplashFrontGeo} castShadow>
          <meshPhysicalMaterial color="#fcf7ef" roughness={0.14} clearcoat={0.78} clearcoatRoughness={0.08} />
        </mesh>
        <mesh geometry={milkSplashBackGeo} castShadow>
          <meshPhysicalMaterial color="#faf3e8" roughness={0.16} clearcoat={0.75} clearcoatRoughness={0.1} />
        </mesh>
        {DROPLETS.map((d, idx) => (
          <mesh key={idx} position={d.pos} castShadow>
            <sphereGeometry args={[d.r, 14, 12]} />
            <meshPhysicalMaterial
              color={d.type === 'pearl' ? '#faf5ed' : '#9c562a'}
              roughness={0.1}
              clearcoat={0.95}
            />
          </mesh>
        ))}
      </group>

      {/* Curated Creased Roasted Beans */}
      <group ref={accentBeansRef}>
        {ACCENT_BEANS.slice(0, beanCount).map((b, idx) => (
          <mesh key={idx} geometry={beanGeo} position={b.pos} rotation={b.rot} scale={b.s} castShadow>
            <meshStandardMaterial color={idx % 2 === 0 ? '#432011' : '#532916'} roughness={0.36} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
