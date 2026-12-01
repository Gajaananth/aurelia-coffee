import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { clamp01, lerp, smoothstep } from '../scenesConfig.js';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uImpact;
  uniform float uProgress;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec2 centered = uv * 2.0 - 1.0;
    float r = length(centered);
    // Subtle concave meniscus + gentle concentric ripple during active pouring
    float ripple = sin(r * 22.0 - uProgress * 45.0) * 0.0028 * uImpact * smoothstep(0.95, 0.05, r);
    float meniscus = smoothstep(0.75, 1.0, r) * 0.0025;
    pos.z += ripple + meniscus;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uExtraction;
  uniform float uMilkBlend;
  uniform float uRosetta;
  uniform float uProgress;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  // Soft signed distance for feathered rosetta leaf pair
  float rosettaPattern(vec2 p) {
    // Rotate slightly so rosetta faces the camera composition nicely
    float ca = cos(-0.35);
    float sa = sin(-0.35);
    p = mat2(ca, -sa, sa, ca) * p;

    float leaves = 0.0;
    // 6 pairs of tapered feathered leaves from base to crown
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float yCenter = -0.34 + fi * 0.135;
      float spread = 0.34 - fi * 0.036;
      float lobeScale = 1.0 - fi * 0.09;

      vec2 q = vec2(abs(p.x), p.y - yCenter);
      // Slight upward curve on each lobe
      q.y -= (q.x * q.x) * 1.1;
      float d = length(vec2(q.x / (spread * lobeScale), q.y / (0.075 * lobeScale)));
      leaves = max(leaves, smoothstep(1.0, 0.42, d));
    }

    // Crown heart at top
    vec2 h = vec2(abs(p.x), p.y - 0.47);
    h.y -= h.x * 0.38;
    float heart = smoothstep(0.2, 0.07, length(vec2(h.x * 1.05, h.y * 1.4)));

    // Central feathered stem cut
    float stemMask = smoothstep(0.015, 0.045, abs(p.x)) + smoothstep(0.54, 0.42, p.y);
    float stemLine = smoothstep(0.035, 0.008, abs(p.x)) * smoothstep(-0.55, 0.45, p.y) * smoothstep(0.58, 0.45, p.y);

    float pattern = max(leaves, heart);
    pattern = max(pattern * clamp(stemMask, 0.35, 1.0), stemLine * 0.85);
    return clamp(pattern, 0.0, 1.0);
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r = length(centered);
    if (r > 1.0) discard;

    vec3 deepEspresso = vec3(0.145, 0.062, 0.031);
    vec3 tigerCrema   = vec3(0.56, 0.30, 0.14);
    vec3 goldenCrema  = vec3(0.76, 0.51, 0.28);
    vec3 steamedMilk  = vec3(0.975, 0.945, 0.90);

    // Organic crema marbling & tiger striping during extraction
    float angle = atan(centered.y, centered.x);
    float swirl = fbm(centered * 4.5 + vec2(uProgress * 1.4, sin(angle) * 0.35));
    float tiger = fbm(centered * 9.0 - vec2(0.0, uProgress * 2.0));

    float cremaMask = smoothstep(0.15, 0.9, uExtraction) * (0.55 + 0.45 * swirl);
    vec3 cremaCol = mix(tigerCrema, goldenCrema, smoothstep(0.32, 0.72, tiger));
    vec3 baseCol = mix(deepEspresso, cremaCol, cremaMask);

    // Twin impact highlights during extraction
    float hitL = smoothstep(0.26, 0.04, length(centered - vec2(-0.18, 0.0)));
    float hitR = smoothstep(0.26, 0.04, length(centered - vec2(0.18, 0.0)));
    float impactMix = (hitL + hitR) * smoothstep(0.05, 0.5, uExtraction) * (1.0 - uMilkBlend);
    baseCol = mix(baseCol, goldenCrema * 1.08, impactMix * 0.55);

    // Milk pour swirl integration
    vec2 advected = centered + vec2(sin(centered.y * 5.0 + uMilkBlend * 4.0), cos(centered.x * 5.0)) * 0.12 * uMilkBlend;
    float milkStreamSpot = smoothstep(0.58, 0.06, length(advected - vec2(0.08, -0.05)));
    float swirlBands = smoothstep(0.35, 0.75, fbm(advected * 3.8 + uMilkBlend * 1.8));
    vec3 blendedCol = mix(baseCol, mix(goldenCrema, steamedMilk, 0.62), uMilkBlend * (0.45 * swirlBands + 0.55 * milkStreamSpot));

    // Crisp outer caramel ring framing the rosetta
    float outerRing = smoothstep(0.74, 0.98, r);
    vec3 canvasCol = mix(blendedCol, mix(tigerCrema, goldenCrema, 0.5), outerRing * 0.65 * uMilkBlend);

    // Feathered Rosetta Latte Art reveal (Scene 05 late -> Scene 06)
    float artMask = rosettaPattern(centered * 1.12);
    vec3 finalCol = mix(canvasCol, steamedMilk, artMask * uRosetta * 0.94);

    // Subtle specular sheen near cup center-top
    float sheen = smoothstep(0.55, 0.0, length(centered - vec2(-0.22, 0.25))) * 0.06;
    finalCol += vec3(sheen);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

/**
 * Hybrid coffee liquid surface:
 * - Supports optional Blender-rendered MP4/WebM clip scrubbed to scroll progress on desktop/tablet
 *   (when `/media/latte-surface.mp4` is placed in `public/media/`),
 * - Ships a deterministic GLSL procedural shader (espresso crema -> milk swirl -> rosetta art)
 *   that scrubs smoothly forward and backward on every device.
 */
export default function HybridCoffeeSurface({ progressRef, deviceTier, optionalVideoSrc = null }) {
  const meshRef = useRef();
  const videoRef = useRef(null);
  const videoTexRef = useRef(null);

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uProgress: { value: 0 },
        uExtraction: { value: 0 },
        uMilkBlend: { value: 0 },
        uRosetta: { value: 0 },
        uImpact: { value: 0 },
      },
    });
  }, []);

  // Optional Blender video texture hook (activated only if optionalVideoSrc is supplied and desktop/tablet)
  useEffect(() => {
    if (!optionalVideoSrc || deviceTier === 'mobile') return undefined;

    const video = document.createElement('video');
    video.src = optionalVideoSrc;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let active = true;
    const onLoaded = () => {
      if (!active) return;
      const tex = new THREE.VideoTexture(video);
      tex.colorSpace = THREE.SRGBColorSpace;
      videoRef.current = video;
      videoTexRef.current = tex;
      if (meshRef.current) {
        meshRef.current.material = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.2,
          metalness: 0.04,
        });
      }
    };

    video.addEventListener('loadeddata', onLoaded);
    return () => {
      active = false;
      video.removeEventListener('loadeddata', onLoaded);
      if (videoTexRef.current) videoTexRef.current.dispose();
      videoRef.current = null;
      videoTexRef.current = null;
    };
  }, [optionalVideoSrc, deviceTier]);

  useEffect(() => {
    return () => {
      shaderMaterial.dispose();
    };
  }, [shaderMaterial]);

  useFrame(() => {
    const p = progressRef.current;

    const heroShowcase = 1 - smoothstep(0.13, 0.21, p);
    const extractFill = smoothstep(0.515, 0.675, p);
    const milkFill = smoothstep(0.715, 0.855, p);
    const totalFill = Math.max(heroShowcase * 0.94, extractFill * 0.45 + milkFill * 0.5);

    if (!meshRef.current) return;
    meshRef.current.visible = totalFill > 0.01;
    if (!meshRef.current.visible) return;

    // Cup inner cavity height: y = 0.051 (base) .. 0.186 (full drink)
    // Matches GlassCoffeeCup volumetric liquid wall top rim
    const surfaceY = lerp(0.051, 0.186, totalFill);
    const surfaceRadius = lerp(0.083, 0.124, totalFill);

    meshRef.current.position.y = surfaceY;
    meshRef.current.scale.set(surfaceRadius, surfaceRadius, 1);

    // Update shader uniforms
    const extractionActive = smoothstep(0.51, 0.66, p) * (1 - smoothstep(0.67, 0.72, p));
    const pourActive = smoothstep(0.72, 0.84, p) * (1 - smoothstep(0.84, 0.88, p));

    shaderMaterial.uniforms.uProgress.value = p;
    shaderMaterial.uniforms.uExtraction.value = Math.max(heroShowcase, smoothstep(0.515, 0.67, p));
    shaderMaterial.uniforms.uMilkBlend.value = Math.max(heroShowcase, smoothstep(0.715, 0.84, p));
    shaderMaterial.uniforms.uRosetta.value = Math.max(heroShowcase, smoothstep(0.79, 0.905, p));
    shaderMaterial.uniforms.uImpact.value = Math.max(heroShowcase * 0.4, extractionActive, pourActive);

    // Scrub optional Blender video if loaded
    if (videoRef.current && videoRef.current.duration) {
      const localVideoT = clamp01((p - 0.5) / 0.45);
      const targetTime = localVideoT * videoRef.current.duration;
      if (Math.abs(videoRef.current.currentTime - targetTime) > 0.03) {
        videoRef.current.currentTime = targetTime;
      }
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, 0.051, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={shaderMaterial}
      renderOrder={1}
      visible={false}
    >
      <circleGeometry args={[1, deviceTier === 'mobile' ? 32 : 48]} />
    </mesh>
  );
}
