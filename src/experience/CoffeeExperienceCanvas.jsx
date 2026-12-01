import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { clamp01, lerp, sampleCameraPose, smoothstep } from './scenesConfig.js';
import StudioLighting from './components/StudioLighting.jsx';
import EspressoMachine from './components/EspressoMachine.jsx';
import GlassCoffeeCup from './components/GlassCoffeeCup.jsx';
import CoffeeGrinder from './components/CoffeeGrinder.jsx';
import PortafilterRig from './components/PortafilterRig.jsx';
import HybridCoffeeSurface from './components/HybridCoffeeSurface.jsx';
import ExtractionAndPourRig from './components/ExtractionAndPourRig.jsx';

function CameraRig({ progressRef }) {
  const { size } = useThree();
  const targetRef = useRef(new THREE.Vector3(0.02, 0.34, 0.44));
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const offsetVec = useMemo(() => new THREE.Vector3(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const viewDir = useMemo(() => new THREE.Vector3(), []);
  const worldUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame(({ camera, pointer }, delta) => {
    const p = progressRef.current;
    let fov = sampleCameraPose(p, desiredPos, desiredTarget);

    const aspect = size.width / Math.max(size.height, 1);

    // Compute camera right axis from view vector so framing offsets work from any angle
    viewDir.subVectors(desiredTarget, desiredPos).normalize();
    camRight.crossVectors(viewDir, worldUp).normalize();

    if (aspect < 0.85) {
      // Portrait mobile: pull back proportionally to fit full width and place subject in upper 58% of screen
      const distScale = Math.min(2.25, Math.max(1.32, 1.32 / Math.max(aspect, 0.52)));
      offsetVec.subVectors(desiredPos, desiredTarget).multiplyScalar(distScale);
      desiredTarget.y -= 0.14;
      desiredPos.copy(desiredTarget).add(offsetVec);
      fov += 5.5;
    } else if (aspect < 1.25) {
      // Narrow tablet / square window: moderate pullback, minimal horizontal shift
      const distScale = Math.min(1.42, 1.24 / Math.max(aspect, 0.85));
      offsetVec.subVectors(desiredPos, desiredTarget).multiplyScalar(distScale);
      desiredPos.copy(desiredTarget).add(offsetVec);
      desiredTarget.addScaledVector(camRight, -0.1);
      desiredPos.addScaledVector(camRight, -0.1);
      fov += 2.5;
    } else {
      // Wide desktop: shift target along negative camRight so subject sits cleanly right of left editorial text
      // Except during Scene 03 (0.34-0.50) where editorial card sits on the right, so shift subject slightly left
      const rightCardWeight = smoothstep(0.32, 0.38, p) * (1 - smoothstep(0.47, 0.53, p));
      const shiftAmount = lerp(-0.24, 0.22, rightCardWeight);
      desiredTarget.addScaledVector(camRight, shiftAmount);
      desiredPos.addScaledVector(camRight, shiftAmount);
    }

    // Subtle poised commercial micro-parallax in Hero & Final views on desktop
    const parallaxStrength = aspect >= 1.0 && (p < 0.16 || p > 0.86) ? 0.04 : 0.01;
    desiredPos.x += pointer.x * parallaxStrength;
    desiredPos.y += pointer.y * (parallaxStrength * 0.5);

    const smoothing = 1 - Math.exp(-Math.min(delta, 0.05) * 9);
    camera.position.lerp(desiredPos, smoothing);
    targetRef.current.lerp(desiredTarget, smoothing);
    camera.lookAt(targetRef.current);

    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = lerp(camera.fov, clamp01((fov - 24) / 30) * 30 + 24, smoothing);
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

export default function CoffeeExperienceCanvas({ progressRef, deviceTier, isVisible = true }) {
  const dpr = deviceTier === 'mobile' ? [1, 1.2] : deviceTier === 'tablet' ? [1, 1.35] : [1, 1.75];

  return (
    <Canvas
      frameloop={isVisible ? 'always' : 'never'}
      shadows={deviceTier !== 'mobile'}
      dpr={dpr}
      camera={{ position: [0.38, 0.56, 1.56], fov: 36, near: 0.08, far: 30 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
    >
      <StudioLighting deviceTier={deviceTier} />
      <EspressoMachine progressRef={progressRef} />
      <CoffeeGrinder progressRef={progressRef} deviceTier={deviceTier} />
      <PortafilterRig progressRef={progressRef} />
      <GlassCoffeeCup position={[0, 0.108, 0.46]} progressRef={progressRef} deviceTier={deviceTier}>
        <HybridCoffeeSurface progressRef={progressRef} deviceTier={deviceTier} />
      </GlassCoffeeCup>
      <ExtractionAndPourRig progressRef={progressRef} />
      <CameraRig progressRef={progressRef} />
    </Canvas>
  );
}
