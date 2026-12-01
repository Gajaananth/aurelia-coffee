import { useRef, useState } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, Instagram, MapPin, Play,
} from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import ScrollReveal from './components/ScrollReveal.jsx';
import FullPageCoffeeStage from './experience/CoffeeExperience.jsx';
import { SCENES } from './experience/scenesConfig.js';
import OrderSection from './sections/OrderSection.jsx';
import formatLkr from './currency.js';

const coffee = [
  {
    number: '01',
    id: 'velvet-espresso',
    name: 'Velvet Espresso',
    notes: 'Dark chocolate · toasted hazelnut · orange',
    image: 'photo-1510707577719-ae7c14805e3a',
    tag: 'A slow morning',
    priceCents: 40000,
  },
  {
    number: '02',
    id: 'golden-hour',
    name: 'Golden Hour',
    notes: 'Caramel · almond · a little bit of sunshine',
    image: 'photo-1461023058943-07fcbe16d735',
    tag: 'Our house favourite',
    priceCents: 50000,
  },
  {
    number: '03',
    id: 'midnight-mocha',
    name: 'Midnight Mocha',
    notes: 'Cocoa · ripe cherry · soft vanilla',
    image: 'photo-1570968915860-54d5c301fa9f',
    tag: 'For the in-between',
    priceCents: 60000,
  },
];

function Photo({ id, alt, className = '', size = '1000', loading = 'lazy' }) {
  const [failed, setFailed] = useState(false);
  const url = `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${size}&q=82`;

  return (
    <div className={`photo ${className}${failed ? ' photo-fallback' : ''}`}>
      {!failed && <img src={url} alt={alt} loading={loading} onError={() => setFailed(true)} />}
      {failed && <span className="photo-fallback-label">{alt}</span>}
    </div>
  );
}

function Eyebrow({ children, light = false }) {
  return <p className={`eyebrow${light ? ' eyebrow-light' : ''}`}><span />{children}</p>;
}

function SectionTitle({ eyebrow, title, copy, light = false }) {
  return (
    <div className={`section-title${light ? ' section-title-light' : ''}`}>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2>{title}</h2>
      {copy && <p className="section-copy">{copy}</p>}
    </div>
  );
}

function HeroChapter() {
  const scene = SCENES[0];

  return (
    <section className="stage-chapter stage-hero" id="home">
      <div className="chapter-panel hero-editorial">
        <Eyebrow>{scene.eyebrow}</Eyebrow>
        <h1 className="experience-title">
          A little
          <br />
          moment.
          <br />
          <em className="title-magic">
            A lot of magic.
            <svg viewBox="0 0 280 18" fill="none" aria-hidden="true" className="magic-swoosh">
              <path d="M4 13C82 3 196 3 276 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </em>
        </h1>
        <p className="experience-description">{scene.copy}</p>
        <div className="hero-actions">
          <a className="button button-dark hero-pill-btn" href="#collection">
            <span>Explore Our Coffee</span>
            <span className="btn-arrow-circle"><ArrowRight size={14} /></span>
          </a>
        </div>
        <a className="hero-scroll-cue" href="#grinding">
          <span className="mouse-pill"><ArrowDown size={11} /></span>
          <span>Scroll to discover</span>
        </a>
      </div>

      <a className="watch-magic-pill" href="#grinding" aria-label="Watch the brewing ritual">
        <span className="watch-magic-icon"><Play size={14} fill="currentColor" /></span>
        <span>Watch<br />The Magic</span>
      </a>
    </section>
  );
}

function GrindingChapter() {
  const scene = SCENES[1];

  return (
    <section className="stage-chapter stage-left" id="grinding">
      <ScrollReveal className="chapter-panel chapter-card">
        <Eyebrow>{scene.eyebrow}</Eyebrow>
        <h2 className="chapter-heading">
          {scene.title}
          <br />
          <em>{scene.emphasis}</em>
        </h2>
        <p className="experience-description">{scene.copy}</p>
        <div className="chapter-meta">
          <span>Burr Grind · 18.5g Dose</span>
          <a className="underlined-link" href="#preparation">Next: Preparation <ArrowRight size={14} /></a>
        </div>
      </ScrollReveal>
    </section>
  );
}

function PreparationChapter() {
  const scene = SCENES[2];

  return (
    <section className="stage-chapter stage-right" id="preparation">
      <ScrollReveal className="chapter-panel chapter-card">
        <Eyebrow>{scene.eyebrow}</Eyebrow>
        <h2 className="chapter-heading">
          {scene.title}
          <br />
          <em>{scene.emphasis}</em>
        </h2>
        <p className="experience-description">{scene.copy}</p>
        <div className="chapter-meta">
          <span>30lb Calibrated Tamp</span>
          <a className="underlined-link" href="#collection">Next: Extraction <ArrowRight size={14} /></a>
        </div>
      </ScrollReveal>
    </section>
  );
}

function Marquee() {
  return (
    <div className="marquee" aria-label="Made slowly, served with love">
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <span key={copy} aria-hidden={copy === 1}>
            MADE SLOWLY <i>✳</i> SERVED WITH LOVE <i>✳</i> ALWAYS A MOMENT <i>✳</i>
          </span>
        ))}
      </div>
    </div>
  );
}

function Collection({ quantities, totalQuantity, onAdd }) {
  const scene = SCENES[3];

  return (
    <section className="collection section-pad translucent-band" id="collection">
      <ScrollReveal>
        <SectionTitle
          eyebrow={scene.eyebrow}
          title={<>{scene.title}<br /><em>{scene.emphasis}</em></>}
          copy={scene.copy}
        />
      </ScrollReveal>
      <div className="coffee-grid">
        {coffee.map((item, index) => (
          <ScrollReveal className={`coffee-card coffee-card-${index + 1} glass-card`} delay={index * 0.1} key={item.number}>
            <div className="coffee-card-link">
              <div className="coffee-image-wrap">
                <Photo id={item.image} alt={`${item.name} coffee`} className="coffee-image" size="900" />
                <span className="coffee-number">{item.number}</span>
                <span className="coffee-tag">{item.tag}</span>
                <span className="circle-arrow"><ArrowUpRight size={18} /></span>
              </div>
              <div className="coffee-card-copy">
                <div><h3>{item.name}</h3><p>{item.notes}</p></div>
                <span className="coffee-price">From {formatLkr(item.priceCents)}</span>
              </div>
              <button
                className="button button-dark coffee-order-button"
                type="button"
                disabled={totalQuantity >= 12}
                onClick={() => onAdd(item.id)}
              >
                {totalQuantity >= 12
                  ? 'Order limit reached'
                  : quantities[item.id] ? `Add another · ${quantities[item.id]} in order` : 'Add to order'}
                <ArrowRight size={15} />
              </button>
            </div>
          </ScrollReveal>
        ))}
      </div>
      <div className="collection-foot">
        <span>Small batches. Big feelings.</span>
        <a className="underlined-link" href="#order">Continue to your order <ArrowRight size={15} /></a>
      </div>
    </section>
  );
}

function Story() {
  const scene = SCENES[4];

  return (
    <section className="stage-chapter stage-left section-pad" id="story">
      <ScrollReveal className="chapter-panel chapter-card story-panel">
        <Eyebrow>{scene.eyebrow}</Eyebrow>
        <h2 className="chapter-heading">
          {scene.title}
          <br />
          <em>{scene.emphasis}</em>
        </h2>
        <p className="experience-description">{scene.copy}</p>
        <p className="story-subcopy">
          We started Aurelia with a simple thought: coffee deserves more care, and your everyday deserves a little more wonder.
        </p>
        <a className="underlined-link" href="#contact">See the final pour <ArrowRight size={15} /></a>
        <div className="story-signature">With warmth, <span>Aurelia</span></div>
      </ScrollReveal>
    </section>
  );
}

function Gallery() {
  const images = [
    ['photo-1495474472287-4d71bcdd2085', 'A freshly brewed cup of coffee'],
    ['photo-1442512595331-e89e73853f31', 'A barista preparing a pour-over'],
    ['photo-1509042239860-f550ce710b93', 'A cup of coffee in soft sunlight'],
    ['photo-1445116572660-236099ec97a0', 'Inside the Aurelia coffee house'],
  ];

  return (
    <section className="gallery section-pad translucent-band" id="gallery">
      <ScrollReveal>
        <div className="gallery-heading">
          <SectionTitle eyebrow="Little things, lovely moments" title={<>A life well-<em>caffeinated.</em></>} />
          <a className="social-link" href="https://www.instagram.com/" target="_blank" rel="noreferrer">
            <Instagram size={16} /> Follow along <ArrowUpRight size={14} />
          </a>
        </div>
      </ScrollReveal>
      <div className="gallery-grid">
        {images.map(([image, alt], index) => (
          <ScrollReveal className={`gallery-item gallery-item-${index + 1} glass-card`} key={image} delay={index * 0.06}>
            <Photo id={image} alt={alt} className="gallery-photo" size="800" />
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

function Contact() {
  const scene = SCENES[5];

  return (
    <section className="stage-chapter stage-left section-pad" id="contact">
      <ScrollReveal className="chapter-panel chapter-card">
        <Eyebrow>{scene.eyebrow}</Eyebrow>
        <h2 className="chapter-heading">
          {scene.title}
          <br />
          <em>{scene.emphasis}</em>
        </h2>
        <p className="experience-description">{scene.copy}</p>
        <div className="contact-actions contact-actions-left">
          <a className="button button-dark" href="#collection">
            {scene.ctaLabel} <ArrowRight size={16} />
          </a>
          <a className="underlined-link" href="https://maps.google.com/?q=coffee+shop" target="_blank" rel="noreferrer">
            <MapPin size={15} /> Find our coffee house
          </a>
        </div>
      </ScrollReveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <a className="brand footer-brand" href="#home">
          <span className="brand-mark"><span className="brand-leaf">a</span></span>
          <span>AURELIA<span className="brand-sub">COFFEE HOUSE</span></span>
        </a>
        <p>A little moment.<br />A lot of magic.</p>
        <nav className="footer-links" aria-label="Footer navigation">
          <a href="#collection">Our coffee</a>
          <a href="#grinding">The ritual</a>
          <a href="#story">Our story</a>
          <a href="#contact">Visit us</a>
        </nav>
        <a className="footer-back" href="#home">Back to the top <ArrowUpRight size={15} /></a>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Aurelia Coffee House. Made with care.</span>
        <span>Good things take time <i>✳</i></span>
      </div>
    </footer>
  );
}

export default function App() {
  const mainRef = useRef(null);
  const [quantities, setQuantities] = useState({});

  function addToOrder(productId, change = 1) {
    setQuantities((current) => {
      const nextQuantity = (current[productId] || 0) + change;
      const currentTotal = Object.values(current).reduce((total, quantity) => total + quantity, 0);
      if (nextQuantity <= 0) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      if (nextQuantity > 12 || currentTotal + change > 12) return current;
      return { ...current, [productId]: nextQuantity };
    });
  }

  function clearOrder() {
    setQuantities({});
  }

  return (
    <>
      <Navbar />
      <FullPageCoffeeStage mainRef={mainRef} />
      <main ref={mainRef} className="fullpage-main">
        <HeroChapter />
        <GrindingChapter />
        <PreparationChapter />
        <Marquee />
        <Collection
          quantities={quantities}
          totalQuantity={Object.values(quantities).reduce((total, quantity) => total + quantity, 0)}
          onAdd={addToOrder}
        />
        <OrderSection
          products={coffee}
          quantities={quantities}
          onQuantityChange={addToOrder}
          onClearOrder={clearOrder}
        />
        <Story />
        <Gallery />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
