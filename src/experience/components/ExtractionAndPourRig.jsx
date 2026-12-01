import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { lerp, rangeProgress, smoothstep } from '../scenesConfig.js';

/**
 * Coordinates Scene 04 twin espresso streams from the portafilter spouts into the cup
 * and Scene 05 stainless milk pitcher pouring microfoam smoothly into the cup.
 */
export default function ExtractionAndPourRig({ progressRef }) {
  const streamsGroupRef = useRef();
  const streamLRef = useRef();
  const streamRRef = useRef();
  const pitcherGroupRef = useRef();
  const milkStreamRef = useRef();

  const { pitcherGeo, pitcherHandleGeo, milkStreamGeo } = useMemo(() => {
    // Flared barista pitcher body
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.115, 0.0),
      new THREE.Vector2(0.122, 0.03),
      new THREE.Vector2(0.105, 0.16),
      new THREE.Vector2(0.095, 0.215),
      new THREE.Vector2(0.104, 0.235),
      new THREE.Vector2(0.097, 0.235),
      new THREE.Vector2(0.089, 0.205),
      new THREE.Vector2(0.098, 0.15),
      new THREE.Vector2(0.112, 0.025),
      new THREE.Vector2(0.0, 0.015),
    ];

    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.096, 0.205, 0),
      new THREE.Vector3(0.162, 0.21, 0),
      new THREE.Vector3(0.178, 0.14, 0),
      new THREE.Vector3(0.155, 0.068, 0),
      new THREE.Vector3(0.114, 0.055, 0),
    ]);

    // Parabolic curved milk pour stream anchored at rotated pitcher spout ([0.062, 0.618, 0.46])
    const pourCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(-0.025, -0.06, 0.0),
      new THREE.Vector3(-0.042, -0.18, 0.0),
      new THREE.Vector3(-0.048, -0.345, 0.0),
    ]);

    return {
      pitcherGeo: new THREE.LatheGeometry(pts, 40),
      pitcherHandleGeo: new THREE.TubeGeometry(hCurve, 24, 0.011, 10, false),
      milkStreamGeo: new THREE.TubeGeometry(pourCurve, 22, 0.0085, 12, false),
    };
  }, []);

  useEffect(() => {
    return () => {
      pitcherGeo.dispose();
      pitcherHandleGeo.dispose();
      milkStreamGeo.dispose();
    };
  }, [pitcherGeo, pitcherHandleGeo, milkStreamGeo]);

  useFrame(({ clock }) => {
    const p = progressRef.current;
    const t = clock.elapsedTime;

    // Scene 01 Hero showcase shows simultaneous twin espresso streams + milk pour,
    // fading cleanly out at 0.12->0.17 before live extraction (0.51->0.675) & pour (0.685->0.875)
    const heroShowcase = 1 - smoothstep(0.11, 0.165, p);

    // Scene 04: Twin Espresso Streams (0.51 -> 0.675) + Hero showcase
    if (streamsGroupRef.current) {
      const startGrow = smoothstep(0.51, 0.535, p);
      const endFade = 1 - smoothstep(0.655, 0.678, p);
      const liveActive = startGrow * endFade;
      const active = Math.max(heroShowcase, liveActive);
      streamsGroupRef.current.visible = active > 0.01;

      if (streamsGroupRef.current.visible) {
        const extractFill = Math.max(heroShowcase * 0.94, smoothstep(0.515, 0.675, p));
        const surfaceWorldY = 0.108 + lerp(0.051, 0.184, extractFill);
        const topY = 0.578;
        const height = Math.max(0.05, topY - surfaceWorldY);

        [streamLRef.current, streamRRef.current].forEach((mesh, idx) => {
          if (!mesh) return;
          const pulse = 0.92 + Math.sin(t * 14 + idx * 1.7) * 0.08;
          mesh.position.y = surfaceWorldY + height * 0.5;
          mesh.scale.set(active * pulse, (height / 0.4) * Math.max(heroShowcase, startGrow), active * pulse);
        });
      }
    }

    // Scene 05: Stainless Steel Milk Pitcher & Pour Stream (0.685 -> 0.87) + Hero showcase
    if (pitcherGroupRef.current) {
      const enter = smoothstep(0.685, 0.725, p);
      const exit = smoothstep(0.835, 0.875, p);
      const livePresence = enter * (1 - exit);
      const presence = Math.max(heroShowcase, livePresence);

      const liveTilt = smoothstep(0.715, 0.815, p) * (1 - smoothstep(0.825, 0.865, p));
      const tilt = Math.max(heroShowcase * 0.95, liveTilt);

      pitcherGroupRef.current.visible = presence > 0.01;
      if (pitcherGroupRef.current.visible) {
        pitcherGroupRef.current.position.set(
          lerp(0.78, 0.285, presence),
          lerp(0.58, 0.48, presence) + tilt * 0.02,
          0.46,
        );
        pitcherGroupRef.current.rotation.z = lerp(0.08, 0.66, tilt);
      }

      if (milkStreamRef.current) {
        const liveFlow = smoothstep(0.722, 0.745, p) * (1 - smoothstep(0.822, 0.848, p));
        const pourFlow = Math.max(heroShowcase, liveFlow);
        milkStreamRef.current.visible = pourFlow > 0.02;
        if (milkStreamRef.current.visible) {
          const ribbonPulse = 0.9 + Math.sin(rangeProgress(p, 0.72, 0.85) * 18) * 0.1;
          milkStreamRef.current.scale.set(1, pourFlow, pourFlow * ribbonPulse);
        }
      }
    }
  });

  return (
    <>
      {/* Twin Golden Espresso Streams (under portafilter spouts at x=±0.028, z=0.46) */}
      <group ref={streamsGroupRef} visible={false}>
        <mesh ref={streamLRef} position={[-0.028, 0.38, 0.46]}>
          <cylinderGeometry args={[0.008, 0.0045, 0.4, 14]} />
          <meshPhysicalMaterial color="#8c4a21" roughness={0.14} clearcoat={0.7} />
        </mesh>
        <mesh ref={streamRRef} position={[0.028, 0.38, 0.46]}>
          <cylinderGeometry args={[0.008, 0.0045, 0.4, 14]} />
          <meshPhysicalMaterial color="#8c4a21" roughness={0.14} clearcoat={0.7} />
        </mesh>
      </group>

      {/* Brushed Stainless Barista Pitcher */}
      <group ref={pitcherGroupRef} position={[0.78, 0.58, 0.46]} visible={false}>
        <mesh geometry={pitcherGeo} castShadow>
          <meshStandardMaterial color="#e1dbd2" roughness={0.14} metalness={0.95} />
        </mesh>
        <mesh geometry={pitcherHandleGeo} castShadow>
          <meshStandardMaterial color="#e1dbd2" roughness={0.14} metalness={0.95} />
        </mesh>
        {/* Steamed Milk Inside Pitcher */}
        <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.095, 28]} />
          <meshStandardMaterial color="#fbf7f1" roughness={0.22} />
        </mesh>
      </group>

      {/* Silky Steamed Milk Stream */}
      <mesh ref={milkStreamRef} position={[0.062, 0.618, 0.46]} geometry={milkStreamGeo} visible={false}>
        <meshPhysicalMaterial color="#fcf8f2" roughness={0.18} clearcoat={0.45} />
      </mesh>
    </>
  );
}
