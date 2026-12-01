import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { rangeProgress, smoothstep } from '../scenesConfig.js';

function createGaugeTexture(label, needleAngle = -0.7) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fbf7f0';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#381b10';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  // Tick marks
  for (let i = 0; i <= 12; i += 1) {
    const a = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    const r0 = i % 3 === 0 ? 86 : 94;
    const r1 = 104;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.strokeStyle = i >= 7 && i <= 10 ? '#b8794e' : '#381b10';
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.fillStyle = '#5e4334';
  ctx.font = '600 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 184);

  // Center pin
  ctx.fillStyle = '#381b10';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  // Reference tick for static base
  const nx = 128 + Math.cos(needleAngle) * 76;
  const ny = 128 + Math.sin(needleAngle) * 76;
  ctx.strokeStyle = '#b8794e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(nx, ny);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function EspressoMachine({ progressRef }) {
  const brewPaddleRef = useRef();
  const brewNeedleRef = useRef();
  const steamPurgeRef = useRef();
  const ambientSteamRef = useRef();

  const {
    bodyProfileGeo,
    groupCollarGeo,
    steamWandGeo,
    warmCupGeo,
    brewGaugeTex,
    steamGaugeTex,
  } = useMemo(() => {
    // Rounded chassis side silhouette extruded along X
    const shape = new THREE.Shape();
    const w = 0.72;
    const h = 0.96;
    const r = 0.08;
    shape.moveTo(-w / 2 + r, 0);
    shape.lineTo(w / 2 - r, 0);
    shape.quadraticCurveTo(w / 2, 0, w / 2, r);
    shape.lineTo(w / 2, h - r);
    shape.quadraticCurveTo(w / 2, h, w / 2 - 0.06, h);
    shape.lineTo(-w / 2 + 0.14, h);
    shape.quadraticCurveTo(-w / 2, h, -w / 2, h - 0.16);
    shape.lineTo(-w / 2, r);
    shape.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 5,
    });
    extrude.center();
    extrude.rotateY(Math.PI / 2);

    // Group head bell LatheGeometry
    const groupPts = [
      new THREE.Vector2(0.155, 0.16),
      new THREE.Vector2(0.155, 0.11),
      new THREE.Vector2(0.135, 0.08),
      new THREE.Vector2(0.132, 0.02),
      new THREE.Vector2(0.142, 0.0),
      new THREE.Vector2(0.112, 0.0),
      new THREE.Vector2(0.106, 0.03),
      new THREE.Vector2(0.0, 0.03),
    ];

    // Curved steam wand
    const wandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.78, 0.36),
      new THREE.Vector3(-0.39, 0.65, 0.42),
      new THREE.Vector3(-0.42, 0.46, 0.47),
      new THREE.Vector3(-0.39, 0.31, 0.49),
    ]);

    const cupPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.062, 0.0),
      new THREE.Vector2(0.085, 0.08),
      new THREE.Vector2(0.095, 0.14),
      new THREE.Vector2(0.085, 0.14),
      new THREE.Vector2(0.056, 0.014),
      new THREE.Vector2(0.0, 0.014),
    ];

    return {
      bodyProfileGeo: extrude,
      groupCollarGeo: new THREE.LatheGeometry(groupPts, 36),
      steamWandGeo: new THREE.TubeGeometry(wandCurve, 24, 0.013, 12, false),
      warmCupGeo: new THREE.LatheGeometry(cupPts, 28),
      brewGaugeTex: createGaugeTexture('BREW BAR', Math.PI * 0.78),
      steamGaugeTex: createGaugeTexture('STEAM', Math.PI * 1.35),
    };
  }, []);

  useEffect(() => {
    return () => {
      bodyProfileGeo.dispose();
      groupCollarGeo.dispose();
      steamWandGeo.dispose();
      warmCupGeo.dispose();
      brewGaugeTex.dispose();
      steamGaugeTex.dispose();
    };
  }, [bodyProfileGeo, groupCollarGeo, steamWandGeo, warmCupGeo, brewGaugeTex, steamGaugeTex]);

  useFrame(({ clock }) => {
    const p = progressRef.current;
    const t = clock.elapsedTime;

    // Brew paddle rotates during extraction (0.50 -> 0.68)
    const extractActive = smoothstep(0.495, 0.525, p) * (1 - smoothstep(0.665, 0.69, p));
    if (brewPaddleRef.current) {
      brewPaddleRef.current.rotation.y = -0.45 + extractActive * 0.9;
    }

    // Brew pressure needle climbs to 9 bar during extraction
    if (brewNeedleRef.current) {
      const pressure = smoothstep(0.505, 0.545, p) * (1 - smoothstep(0.66, 0.695, p));
      brewNeedleRef.current.rotation.z = 2.2 - pressure * 2.55;
    }

    // Steam purge mist right before milk pouring (0.67 -> 0.73)
    if (steamPurgeRef.current) {
      const purge = Math.sin(rangeProgress(p, 0.67, 0.73) * Math.PI);
      steamPurgeRef.current.visible = purge > 0.03;
      steamPurgeRef.current.scale.setScalar(0.55 + purge * 0.9);
      steamPurgeRef.current.position.y = 0.25 - purge * 0.08;
      steamPurgeRef.current.material.opacity = purge * 0.24;
    }

    // Gentle ambient steam above cup during Hero & Final scenes
    if (ambientSteamRef.current) {
      const heroOrFinal =
        (1 - smoothstep(0.14, 0.22, p)) * 0.65 + smoothstep(0.84, 0.93, p) * 0.9;
      ambientSteamRef.current.visible = heroOrFinal > 0.04;
      ambientSteamRef.current.children.forEach((child, idx) => {
        const phase = (t * 0.32 + idx * 0.33) % 1;
        child.position.y = 0.35 + phase * 0.34;
        child.position.x = Math.sin(t * 0.9 + idx * 2.1) * 0.025;
        child.scale.setScalar(0.75 + phase * 0.9);
        child.material.opacity = Math.sin(phase * Math.PI) * 0.16 * heroOrFinal;
      });
    }
  });

  return (
    <group position={[0, 0, -0.05]}>
      {/* Rubber isolation feet */}
      {[
        [-0.42, 0.018, -0.26],
        [0.42, 0.018, -0.26],
        [-0.42, 0.018, 0.26],
        [0.42, 0.018, 0.26],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <cylinderGeometry args={[0.04, 0.046, 0.036, 18]} />
          <meshStandardMaterial color="#2a160e" roughness={0.65} />
        </mesh>
      ))}

      {/* Main Warm Ivory Powder-Coated Chassis */}
      <mesh geometry={bodyProfileGeo} position={[0, 0.52, -0.04]} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#f3ece2"
          roughness={0.34}
          metalness={0.08}
          clearcoat={0.25}
          clearcoatRoughness={0.38}
        />
      </mesh>

      {/* Brushed Stainless Front Cowl & Upper Fascia */}
      <mesh position={[0, 0.78, 0.31]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.36, 0.14]} />
        <meshStandardMaterial color="#d9d3ca" roughness={0.22} metalness={0.88} />
      </mesh>

      {/* Dark Espresso Accent Trim Strip */}
      <mesh position={[0, 0.97, 0.32]}>
        <boxGeometry args={[0.94, 0.024, 0.15]} />
        <meshStandardMaterial color="#361c11" roughness={0.42} metalness={0.25} />
      </mesh>

      {/* Top Cup Warmer Tray & Chrome Guard Rails */}
      <mesh position={[0, 1.015, -0.06]} receiveShadow>
        <boxGeometry args={[0.88, 0.025, 0.56]} />
        <meshStandardMaterial color="#d2cbc1" roughness={0.26} metalness={0.84} />
      </mesh>
      <mesh position={[-0.43, 1.06, -0.06]} castShadow>
        <boxGeometry args={[0.018, 0.075, 0.54]} />
        <meshStandardMaterial color="#e0dad2" roughness={0.15} metalness={0.95} />
      </mesh>
      <mesh position={[0.43, 1.06, -0.06]} castShadow>
        <boxGeometry args={[0.018, 0.075, 0.54]} />
        <meshStandardMaterial color="#e0dad2" roughness={0.15} metalness={0.95} />
      </mesh>
      <mesh position={[0, 1.06, -0.32]} castShadow>
        <boxGeometry args={[0.88, 0.075, 0.018]} />
        <meshStandardMaterial color="#e0dad2" roughness={0.15} metalness={0.95} />
      </mesh>

      {/* Stacked Porcelain Cups on Cup Warmer */}
      <mesh geometry={warmCupGeo} position={[-0.24, 1.028, -0.08]} castShadow>
        <meshPhysicalMaterial color="#faf6ef" roughness={0.18} clearcoat={0.5} />
      </mesh>
      <mesh geometry={warmCupGeo} position={[-0.04, 1.028, -0.14]} castShadow>
        <meshPhysicalMaterial color="#faf6ef" roughness={0.18} clearcoat={0.5} />
      </mesh>

      {/* Dual Analog Pressure Gauges */}
      {[
        { pos: [-0.24, 0.82, 0.382], tex: brewGaugeTex, hasLiveNeedle: true },
        { pos: [0.24, 0.82, 0.382], tex: steamGaugeTex, hasLiveNeedle: false },
      ].map((g, idx) => (
        <group key={idx} position={g.pos}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.076, 0.028, 32]} />
            <meshStandardMaterial color="#dcd6cd" roughness={0.15} metalness={0.94} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <circleGeometry args={[0.062, 32]} />
            <meshBasicMaterial map={g.tex} />
          </mesh>
          {g.hasLiveNeedle && (
            <group ref={brewNeedleRef} position={[0, 0, 0.018]} rotation={[0, 0, 2.2]}>
              <mesh position={[0, 0.022, 0]}>
                <boxGeometry args={[0.004, 0.044, 0.002]} />
                <meshStandardMaterial color="#2a150d" />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Machined Group Head Assembly (aligned to x=0, z=0.51 -> cup at z=0.46 relative to world) */}
      <group position={[0, 0.72, 0.51]}>
        <mesh position={[0, 0.1, -0.08]} castShadow>
          <boxGeometry args={[0.26, 0.14, 0.18]} />
          <meshStandardMaterial color="#d4cdc4" roughness={0.16} metalness={0.94} />
        </mesh>
        <mesh geometry={groupCollarGeo} position={[0, 0.0, 0]} castShadow>
          <meshStandardMaterial color="#e0dad2" roughness={0.13} metalness={0.96} />
        </mesh>
        {/* Brass Shower Screen */}
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.098, 0.098, 0.008, 24]} />
          <meshStandardMaterial color="#b98b56" roughness={0.32} metalness={0.85} />
        </mesh>
        {/* Brew Paddle */}
        <group ref={brewPaddleRef} position={[0, 0.18, 0.01]} rotation={[0, -0.45, 0]}>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.03, 18]} />
            <meshStandardMaterial color="#dcd6cd" roughness={0.16} metalness={0.94} />
          </mesh>
          <mesh position={[0, 0.01, 0.07]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.008, 0.008, 0.12, 12]} />
            <meshStandardMaterial color="#dcd6cd" roughness={0.16} metalness={0.94} />
          </mesh>
          <mesh position={[0, 0.01, 0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.014, 0.05, 16]} />
            <meshStandardMaterial color="#3c2014" roughness={0.44} />
          </mesh>
        </group>
      </group>

      {/* Steam Knob & Articulated Steam Wand */}
      <group position={[-0.34, 0.81, 0.36]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.046, 0.045, 24]} />
          <meshStandardMaterial color="#381d11" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.026]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.008, 18]} />
          <meshStandardMaterial color="#c99567" roughness={0.25} metalness={0.85} />
        </mesh>
      </group>
      <mesh geometry={steamWandGeo} castShadow>
        <meshStandardMaterial color="#e0dad2" roughness={0.13} metalness={0.96} />
      </mesh>
      <mesh ref={steamPurgeRef} position={[-0.39, 0.25, 0.49]} visible={false}>
        <sphereGeometry args={[0.08, 16, 12]} />
        <meshBasicMaterial color="#fbf7f2" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* Drip Tray Base & Slotted Grill */}
      <group position={[0, 0.056, 0.46]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.102, 0.42]} />
          <meshStandardMaterial color="#cbc3b9" roughness={0.24} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0.053, 0]} receiveShadow>
          <boxGeometry args={[0.9, 0.008, 0.36]} />
          <meshStandardMaterial color="#422a1e" roughness={0.4} metalness={0.65} />
        </mesh>
      </group>

      {/* Ambient Cup Steam Wisps (Scene 01 & Scene 06) */}
      <group ref={ambientSteamRef} position={[0, 0.11, 0.51]}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} position={[0, 0.4, 0]}>
            <sphereGeometry args={[0.065, 12, 10]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.08} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
