import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { lerp, smoothstep } from '../scenesConfig.js';

function createGroundsTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a2515';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i += 1) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const y = Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1) * 512;
    ctx.fillStyle = i % 4 === 0 ? '#7a4528' : i % 3 === 0 ? '#2b1209' : '#5e311c';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPowderMoundGeometry() {
  // Conical dome that tamps cleanly into a flat espresso puck
  const geo = new THREE.CylinderGeometry(0.091, 0.086, 0.064, 36, 6);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    if (v.y > 0.01) {
      const r = Math.hypot(v.x, v.z) / 0.091;
      const dome = Math.max(0, 1 - r * r) * 0.026;
      const grain = (Math.sin(v.x * 160) * Math.cos(v.z * 160)) * 0.0025;
      v.y += dome + grain;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Portafilter + coffee grounds bed + precision tamper.
 * Travels smoothly from grinder cradle ([1.14, 0.42, 0.24])
 * into machine group head ([0.0, 0.685, 0.46]) during Scene 03.
 */
export default function PortafilterRig({ progressRef }) {
  const portafilterRef = useRef();
  const groundsRef = useRef();
  const tamperRef = useRef();

  const { basketGeo, spoutCurveL, spoutCurveR, groundsTex, powderMoundGeo } = useMemo(() => {
    const basketPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.092, 0.022),
      new THREE.Vector2(0.098, 0.072),
      new THREE.Vector2(0.114, 0.076),
      new THREE.Vector2(0.114, 0.084),
      new THREE.Vector2(0.093, 0.084),
      new THREE.Vector2(0.089, 0.026),
      new THREE.Vector2(0.068, 0.008),
      new THREE.Vector2(0.0, 0.008),
    ];

    const cL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.008, 0),
      new THREE.Vector3(-0.025, -0.042, 0),
      new THREE.Vector3(-0.028, -0.078, 0),
    ]);

    const cR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.008, 0),
      new THREE.Vector3(0.025, -0.042, 0),
      new THREE.Vector3(0.028, -0.078, 0),
    ]);

    return {
      basketGeo: new THREE.LatheGeometry(basketPts, 36),
      spoutCurveL: new THREE.TubeGeometry(cL, 14, 0.011, 10, false),
      spoutCurveR: new THREE.TubeGeometry(cR, 14, 0.011, 10, false),
      groundsTex: createGroundsTexture(),
      powderMoundGeo: createPowderMoundGeometry(),
    };
  }, []);

  useEffect(() => {
    return () => {
      basketGeo.dispose();
      spoutCurveL.dispose();
      spoutCurveR.dispose();
      groundsTex.dispose();
      powderMoundGeo.dispose();
    };
  }, [basketGeo, spoutCurveL, spoutCurveR, groundsTex, powderMoundGeo]);

  useFrame(() => {
    const p = progressRef.current;

    // Grounds grow during Scene 02 (0.20 -> 0.34), settle & tamp flat in Scene 03 (0.35 -> 0.41)
    if (groundsRef.current) {
      const fill = smoothstep(0.195, 0.34, p);
      const tamp = smoothstep(0.36, 0.405, p);
      groundsRef.current.visible = fill > 0.01;
      // Mound starts tall & conical, compresses into dense flat puck
      const scaleY = Math.max(0.02, fill * lerp(1.25, 0.62, tamp));
      groundsRef.current.scale.set(lerp(0.86, 1.0, fill), scaleY, lerp(0.86, 1.0, fill));
      groundsRef.current.position.y = lerp(0.022, 0.048, fill) - tamp * 0.014;
    }

    // Calibrated tamper descent & lift (0.33 -> 0.46)
    if (tamperRef.current) {
      const enter = smoothstep(0.325, 0.355, p);
      const press = smoothstep(0.36, 0.405, p);
      const exit = smoothstep(0.41, 0.455, p);
      const visible = enter > 0.01 && exit < 0.99;

      tamperRef.current.visible = visible;
      if (visible) {
        const downY = lerp(0.86, 0.502, press);
        const upY = lerp(downY, 0.92, exit);
        tamperRef.current.position.set(1.14, upY, 0.24);
        tamperRef.current.scale.setScalar(lerp(0.65, 1.0, enter) * (1 - exit * 0.3));
      }
    }

    // Portafilter rests locked in group head during Scene 01 hero showcase (0.00 -> 0.12),
    // moves into grinder cradle (0.12 -> 0.19) to receive fresh powder, then locks back in (0.43 -> 0.50)
    if (portafilterRef.current) {
      const toGrinder = smoothstep(0.115, 0.195, p);
      const lift = smoothstep(0.425, 0.455, p);
      const backToGroup = smoothstep(0.435, 0.485, p);
      const lockTwist = smoothstep(0.478, 0.505, p);

      const inMachineWeight = Math.max(1 - toGrinder, backToGroup);
      const x = lerp(1.14, 0.0, inMachineWeight);
      const y = lerp(0.415, 0.652, inMachineWeight) + Math.sin(lift * Math.PI) * 0.045 * (1 - backToGroup);
      const z = lerp(0.24, 0.46, inMachineWeight);

      const yaw = p < 0.2 ? lerp(0.0, -0.62, toGrinder) : lerp(-0.62, 0.0, lockTwist);
      portafilterRef.current.position.set(x, y, z);
      portafilterRef.current.rotation.y = yaw;
    }
  });

  return (
    <>
      <group ref={portafilterRef} position={[1.14, 0.415, 0.24]} rotation={[0, -0.62, 0]}>
        {/* Stainless Basket & Ring */}
        <mesh geometry={basketGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#d8d1c8" roughness={0.16} metalness={0.94} />
        </mesh>

        {/* Dual Extraction Spouts */}
        <mesh geometry={spoutCurveL} castShadow>
          <meshStandardMaterial color="#d4cdc4" roughness={0.16} metalness={0.94} />
        </mesh>
        <mesh geometry={spoutCurveR} castShadow>
          <meshStandardMaterial color="#d4cdc4" roughness={0.16} metalness={0.94} />
        </mesh>

        {/* Neck Collar */}
        <mesh position={[0, 0.04, 0.13]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.025, 0.08, 16]} />
          <meshStandardMaterial color="#d4cdc4" roughness={0.16} metalness={0.94} />
        </mesh>

        {/* Turned Walnut Handle */}
        <mesh position={[0, 0.04, 0.285]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.024, 0.032, 0.24, 22]} />
          <meshStandardMaterial color="#4b2919" roughness={0.44} metalness={0.08} />
        </mesh>
        {/* Chrome Pommel Endcap */}
        <mesh position={[0, 0.04, 0.408]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.031, 0.028, 0.018, 22]} />
          <meshStandardMaterial color="#dcd6cd" roughness={0.15} metalness={0.95} />
        </mesh>

        {/* Coffee Grounds Mound / Tamped Puck */}
        <mesh ref={groundsRef} geometry={powderMoundGeo} position={[0, 0.044, 0]} visible={false} castShadow>
          <meshStandardMaterial map={groundsTex} roughness={0.92} metalness={0.02} />
        </mesh>
      </group>

      {/* Calibrated Espresso Tamper */}
      <group ref={tamperRef} position={[1.14, 0.86, 0.24]} visible={false}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.089, 0.089, 0.028, 28]} />
          <meshStandardMaterial color="#dcd6cd" roughness={0.14} metalness={0.96} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.026, 0.042, 0.024, 20]} />
          <meshStandardMaterial color="#c99567" roughness={0.24} metalness={0.86} />
        </mesh>
        <mesh position={[0, 0.075, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.025, 0.1, 22]} />
          <meshStandardMaterial color="#4a2818" roughness={0.44} />
        </mesh>
      </group>
    </>
  );
}
