import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { lerp, rangeProgress, smoothstep } from '../scenesConfig.js';

/**
 * Generates an organic roasted coffee bean geometry with a realistic center crease.
 */
function createCoffeeBeanGeometry() {
  const geo = new THREE.SphereGeometry(0.032, 18, 14);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    // Elongate along Z, widen along X, flatten along Y
    v.x *= 0.85;
    v.z *= 1.28;
    v.y *= 0.58;

    // Flatten the underside and carve the longitudinal crease
    if (v.y < 0) {
      v.y *= 0.55;
      const crease = Math.exp(-(v.x * v.x) / 0.00009) * (1 - Math.abs(v.z) / 0.048);
      v.y += Math.max(0, crease) * 0.011;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

export default function CoffeeGrinder({ progressRef, deviceTier }) {
  const beanMeshRef = useRef();
  const groundsMeshRef = useRef();
  const collarRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const hopperBeanCount = deviceTier === 'mobile' ? 16 : deviceTier === 'tablet' ? 24 : 34;
  const particleCount = deviceTier === 'mobile' ? 24 : deviceTier === 'tablet' ? 44 : 72;

  const { beanGeo, groundGeo, chuteGeo, beanSeeds, groundSeeds } = useMemo(() => {
    const chuteCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, 0.04),
      new THREE.Vector3(-0.04, 0.65, 0.14),
      new THREE.Vector3(-0.08, 0.56, 0.2),
    ]);

    const bSeeds = Array.from({ length: 34 }, (_, i) => {
      const a = i * 2.39996;
      const r = 0.025 + ((i % 7) / 7) * 0.105;
      return {
        angle: a,
        radius: r,
        heightOffset: (i / 34) * 0.21,
        spin: i * 1.17,
        tilt: ((i % 5) - 2) * 0.25,
      };
    });

    const gSeeds = Array.from({ length: 72 }, (_, i) => ({
      phase: i / 72,
      xJitter: Math.sin(i * 12.9898) * 0.032,
      zJitter: Math.cos(i * 78.233) * 0.032,
      scale: 0.9 + (i % 5) * 0.26,
    }));

    return {
      beanGeo: createCoffeeBeanGeometry(),
      groundGeo: new THREE.DodecahedronGeometry(0.0068, 0),
      chuteGeo: new THREE.TubeGeometry(chuteCurve, 16, 0.028, 14, false),
      beanSeeds: bSeeds,
      groundSeeds: gSeeds,
    };
  }, []);

  useEffect(() => {
    return () => {
      beanGeo.dispose();
      groundGeo.dispose();
      chuteGeo.dispose();
    };
  }, [beanGeo, groundGeo, chuteGeo]);

  useFrame(() => {
    const p = progressRef.current;
    const grindT = rangeProgress(p, 0.16, 0.34);

    // Rotate grind collar subtly while grinding
    if (collarRef.current) {
      collarRef.current.rotation.y = grindT * Math.PI * 3.5;
    }

    // Instanced beans spiraling down into the burr throat cleanly on scroll
    if (beanMeshRef.current) {
      for (let i = 0; i < hopperBeanCount; i += 1) {
        const s = beanSeeds[i];
        const spiral = grindT * 4.2;
        const drop = smoothstep(0.05, 0.92, grindT) * 0.22;
        const y = Math.max(0.92, 0.98 + s.heightOffset - drop);
        const radiusScale = Math.max(0.18, 1 - drop * 2.2);
        const angle = s.angle + spiral * (0.4 + (i % 3) * 0.18);

        dummy.position.set(
          Math.cos(angle) * s.radius * radiusScale,
          y,
          Math.sin(angle) * s.radius * radiusScale,
        );
        dummy.rotation.set(s.tilt + spiral * 0.4, angle + s.spin, s.tilt * 0.6);
        const vanish = y <= 0.925 ? 0.001 : 1;
        dummy.scale.setScalar(vanish);
        dummy.updateMatrix();
        beanMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      beanMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Deterministic scroll-scrubbed falling grounds stream from chute into portafilter
    if (groundsMeshRef.current) {
      const streamActive = p >= 0.18 && p <= 0.345;
      groundsMeshRef.current.visible = streamActive;
      if (streamActive) {
        const local = rangeProgress(p, 0.18, 0.345);
        for (let i = 0; i < particleCount; i += 1) {
          const g = groundSeeds[i];
          const fall = (local * 3.8 + g.phase) % 1;
          const fadeOut = 1 - smoothstep(0.85, 1.0, local);
          const fadeIn = smoothstep(0.0, 0.1, local);
          const y = lerp(0.55, 0.425, fall * fall * 0.6 + fall * 0.4);
          const spread = 0.5 + fall * 1.15;

          dummy.position.set(
            -0.08 + g.xJitter * spread,
            y,
            0.2 + g.zJitter * spread,
          );
          dummy.rotation.set(fall * 4, g.phase * 6, fall * 2);
          dummy.scale.setScalar(g.scale * fadeIn * fadeOut);
          dummy.updateMatrix();
          groundsMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        groundsMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group position={[1.22, 0, 0.04]}>
      {/* Grinder Base Plinth */}
      <mesh position={[0, 0.028, 0.06]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.056, 0.52]} />
        <meshStandardMaterial color="#2b170f" roughness={0.46} metalness={0.22} />
      </mesh>

      {/* Main Grinder Column (tilted slightly forward like single-dose grinder) */}
      <group position={[0, 0.46, -0.02]} rotation={[0.08, 0, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.145, 0.175, 0.78, 36]} />
          <meshPhysicalMaterial color="#341c13" roughness={0.38} metalness={0.28} clearcoat={0.2} />
        </mesh>

        {/* Brushed Steel Adjustment Collar */}
        <mesh ref={collarRef} position={[0, 0.37, 0]} castShadow>
          <cylinderGeometry args={[0.152, 0.152, 0.075, 36]} />
          <meshStandardMaterial color="#d8d1c8" roughness={0.2} metalness={0.92} />
        </mesh>

        {/* Brass Accent Ring */}
        <mesh position={[0, 0.325, 0]}>
          <cylinderGeometry args={[0.154, 0.154, 0.012, 36]} />
          <meshStandardMaterial color="#c49060" roughness={0.26} metalness={0.86} />
        </mesh>
      </group>

      {/* Smoked / Clear Bean Hopper */}
      <group position={[0, 1.03, 0.01]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.205, 0.115, 0.28, 36, 1, true]} />
          <meshPhysicalMaterial
            color="#fdfaf6"
            roughness={0.08}
            metalness={0.05}
            transmission={0.72}
            thickness={0.08}
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Hopper Rim & Walnut Lid */}
        <mesh position={[0, 0.142, 0]}>
          <torusGeometry args={[0.205, 0.008, 12, 36]} />
          <meshStandardMaterial color="#dcd5cc" roughness={0.2} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.155, 0]} castShadow>
          <cylinderGeometry args={[0.185, 0.195, 0.018, 32]} />
          <meshStandardMaterial color="#4a2818" roughness={0.48} />
        </mesh>
      </group>

      {/* Grounding Chute */}
      <mesh geometry={chuteGeo} castShadow>
        <meshStandardMaterial color="#d6cfc6" roughness={0.18} metalness={0.92} />
      </mesh>

      {/* Portafilter Cradle Fork */}
      <mesh position={[-0.08, 0.37, 0.2]} castShadow>
        <boxGeometry args={[0.16, 0.016, 0.13]} />
        <meshStandardMaterial color="#cfc8be" roughness={0.22} metalness={0.88} />
      </mesh>

      {/* Instanced Roasted Beans inside Hopper */}
      <instancedMesh ref={beanMeshRef} args={[beanGeo, undefined, hopperBeanCount]} castShadow>
        <meshStandardMaterial color="#4b2515" roughness={0.42} metalness={0.04} />
      </instancedMesh>

      {/* Instanced Falling Coffee Grounds */}
      <instancedMesh ref={groundsMeshRef} args={[groundGeo, undefined, particleCount]}>
        <meshStandardMaterial color="#3c1e12" roughness={0.95} />
      </instancedMesh>
    </group>
  );
}
