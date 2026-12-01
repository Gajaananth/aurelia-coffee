import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

const beans = [
  { position: [-2.5, 1.15, 0], scale: 0.55, speed: 1.1, rotation: [0.3, 0.2, 0.6] },
  { position: [-1.6, -1.05, 0.3], scale: 0.36, speed: 1.4, rotation: [0.5, 0.8, 0.1] },
  { position: [1.85, 1.15, -0.5], scale: 0.47, speed: 0.9, rotation: [0.2, 0.4, 0.5] },
  { position: [2.4, -0.95, 0.2], scale: 0.33, speed: 1.2, rotation: [0.7, 0.1, 0.9] },
  { position: [0.1, 1.65, -1], scale: 0.28, speed: 1.3, rotation: [0.4, 0.5, 0.2] },
  { position: [-2.2, -0.15, -0.8], scale: 0.24, speed: 1, rotation: [0.1, 0.7, 0.3] },
];

function Bean({ position, scale, speed, rotation }) {
  const beanRef = useRef();

  useFrame(({ clock }) => {
    if (!beanRef.current) return;
    const time = clock.elapsedTime * speed;
    beanRef.current.position.y = position[1] + Math.sin(time * 0.7) * 0.12;
    beanRef.current.rotation.x = rotation[0] + Math.sin(time * 0.7) * 0.12;
    beanRef.current.rotation.y = rotation[1] + time * 0.17;
    beanRef.current.rotation.z = rotation[2] + Math.sin(time) * 0.09;
  });

  return (
    <mesh ref={beanRef} position={position} scale={[scale, scale * 0.65, scale * 0.4]}>
      <sphereGeometry args={[1, 16, 12]} />
      <meshStandardMaterial color="#67351f" roughness={0.32} metalness={0.08} />
    </mesh>
  );
}

function BeanField() {
  const group = useRef();
  const beanCount = window.matchMedia('(max-width: 700px)').matches ? 3 : beans.length;

  useFrame(({ clock, pointer }) => {
    if (!group.current) return;
    group.current.rotation.y += (pointer.x * 0.08 - group.current.rotation.y) * 0.012;
    group.current.rotation.x += (-pointer.y * 0.045 - group.current.rotation.x) * 0.012;
    group.current.position.y = Math.sin(clock.elapsedTime * 0.35) * 0.035;
  });

  return (
    <group ref={group}>
      {beans.slice(0, beanCount).map((bean, index) => <Bean key={index} {...bean} />)}
    </group>
  );
}

export default function CoffeeScene() {
  const [isVisible, setIsVisible] = useState(true);
  const sceneRef = useRef(null);

  useEffect(() => {
    const element = sceneRef.current;
    if (!element || !('IntersectionObserver' in window)) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { rootMargin: '100px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={sceneRef} className="bean-scene" aria-hidden="true">
      <Canvas
        frameloop={isVisible ? 'always' : 'never'}
        dpr={[1, 1.25]}
        camera={{ position: [0, 0, 7], fov: 44 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
        fallback={<span className="scene-fallback" />}
      >
        <ambientLight intensity={1.7} />
        <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff0d9" />
        <pointLight position={[-3, -2, 3]} intensity={1.2} color="#c47b4e" />
        <BeanField />
      </Canvas>
    </div>
  );
}
