import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SCENES, getActiveSceneIndex, getDeviceTier } from './scenesConfig.js';

gsap.registerPlugin(ScrollTrigger);

const CoffeeExperienceCanvas = lazy(() => import('./CoffeeExperienceCanvas.jsx'));

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function supportsWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

function StaticFallback({ scene }) {
  const url = `https://images.unsplash.com/${scene.fallbackImage}?auto=format&fit=crop&w=1400&q=82`;
  return (
    <div className="experience-fallback">
      <img src={url} alt={scene.fallbackAlt} />
      <div className="experience-fallback-veil" />
    </div>
  );
}

/**
 * Full-homepage fixed 3D coffee stage & minimal bottom-right chapter scrubber
 * synced via GSAP ScrollTrigger across the entire <main> scroll range.
 */
export default function FullPageCoffeeStage({ mainRef }) {
  const progressRef = useRef(0);
  const railRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [deviceTier, setDeviceTier] = useState(() => getDeviceTier());
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  );
  const webglReady = useMemo(() => supportsWebGL(), []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = () => setReducedMotion(media.matches);
    const onResize = () => setDeviceTier(getDeviceTier());

    media.addEventListener('change', onMotionChange);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      media.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const mainEl = mainRef?.current;
    if (!mainEl) return undefined;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: mainEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: reducedMotion ? false : 0.55,
        onUpdate: (self) => {
          progressRef.current = self.progress;
          if (railRef.current) {
            railRef.current.style.setProperty('--exp-progress', self.progress.toFixed(4));
          }
          const nextIndex = getActiveSceneIndex(self.progress);
          setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
        },
      });
    }, mainEl);

    return () => ctx.revert();
  }, [mainRef, reducedMotion]);

  function jumpToChapter(scene) {
    const targetEl = document.getElementById(scene.id);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  const activeScene = SCENES[activeIndex];

  return (
    <>
      <div className="global-3d-stage" aria-hidden="true">
        {webglReady ? (
          <WebGLErrorBoundary fallback={<StaticFallback scene={activeScene} />}>
            <Suspense fallback={<StaticFallback scene={activeScene} />}>
              <CoffeeExperienceCanvas progressRef={progressRef} deviceTier={deviceTier} isVisible />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          <StaticFallback scene={activeScene} />
        )}
        <div className="global-3d-scrim" />
      </div>

      <aside
        ref={railRef}
        className="chapter-dock"
        aria-label="Brewing sequence chapters"
        style={{ '--exp-progress': 0 }}
      >
        <ol className="chapter-dock-list">
          {SCENES.map((scene, index) => (
            <li key={scene.id}>
              <button
                type="button"
                className={`chapter-dock-btn${index === activeIndex ? ' is-active' : ''}`}
                aria-current={index === activeIndex ? 'step' : undefined}
                title={scene.shortLabel}
                onClick={() => jumpToChapter(scene)}
              >
                {scene.number}
              </button>
            </li>
          ))}
        </ol>
        <div className="chapter-dock-line" aria-hidden="true">
          <div className="chapter-dock-fill" />
        </div>
      </aside>
    </>
  );
}
