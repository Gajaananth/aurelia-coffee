import { ContactShadows, Environment, Lightformer } from '@react-three/drei';

export default function StudioLighting({ deviceTier }) {
  const isMobile = deviceTier === 'mobile';

  return (
    <>
      <color attach="background" args={['#f7efe5']} />
      <fog attach="fog" args={['#f7efe5', 9.0, 19.0]} />

      {/* Warm luminous commercial studio lighting */}
      <ambientLight intensity={0.55} color="#fffaf2" />
      <directionalLight
        position={[3.0, 4.8, 3.6]}
        intensity={1.75}
        color="#fff9f0"
        castShadow={!isMobile}
        shadow-mapSize={isMobile ? [512, 512] : [1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-2.8}
        shadow-camera-right={2.8}
        shadow-camera-top={2.8}
        shadow-camera-bottom={-1.5}
      />
      {/* Left soft fill */}
      <directionalLight position={[-3.6, 2.4, 1.8]} intensity={0.85} color="#f8ede0" />
      {/* Backlit warm glow behind glass cup & splashes */}
      <pointLight position={[0.1, 0.55, -0.55]} intensity={2.1} distance={4.5} color="#ffe8cb" />
      <directionalLight position={[0.5, 2.2, -3.4]} intensity={1.15} color="#fff7ea" />

      {/* High-contrast studio softbox strips for glossy chrome & crystal glass */}
      <Environment resolution={isMobile ? 128 : 256}>
        <Lightformer
          form="rect"
          intensity={2.8}
          position={[0, 4.2, 1.8]}
          scale={[7, 2.6, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          color="#fffdf9"
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          position={[-4.2, 1.8, 1.4]}
          scale={[3.5, 4.8, 1]}
          rotation={[0, Math.PI / 2, 0]}
          color="#faefe2"
        />
        <Lightformer
          form="rect"
          intensity={1.85}
          position={[4.2, 2.0, 1.2]}
          scale={[3.5, 4.5, 1]}
          rotation={[0, -Math.PI / 2, 0]}
          color="#fff3e2"
        />
        <Lightformer
          form="ring"
          intensity={1.45}
          position={[0.2, 1.1, 4.2]}
          scale={3.0}
          color="#fff9f0"
        />
      </Environment>

      {/* Honed warm ivory studio floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 18]} />
        <meshStandardMaterial color="#eee2d3" roughness={0.78} metalness={0.03} />
      </mesh>

      {!isMobile && (
        <ContactShadows
          position={[0.25, 0.002, 0.25]}
          opacity={0.34}
          scale={7}
          blur={2.2}
          far={2.8}
          color="#3b2013"
        />
      )}
    </>
  );
}
