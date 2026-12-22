import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import { motion, useScroll, useTransform } from 'framer-motion';
import Navbar from '../components/Navbar/Navbar';
import heroFoundryBg from '../assets/hero-foundry-bg.jpg';
import heroParallaxFg from '../assets/hero-parallax-fg.png';
import factoryBuildingImg from '../assets/SRI JYOTHI FACT.png';
import factoryFloorImg from '../assets/Third image.png';
import heroFactoryImg from '../assets/hero-factory.png';
import ingotProductImg from '../assets/ingot-product.png';
import dieCastBundleImg from '../assets/gallery/products_1785953588617.png';
import manufacturingImg from '../assets/manufacturing-process.png';
import techCastingImg from '../assets/gallery/production_1785953682068.png';
import techSpectroImg from '../assets/gallery/quality_1785953600519.png';
import techSmeltingImg from '../assets/gallery/raw_material_1785953667030.png';
import './Home.css';

const SOLUTION_ROWS = [
  {
    num: '01',
    title: 'Alloy Manufacturing',
    desc: 'High-purity ADC12, LM6, LM24 & A356 aluminium alloy ingots.',
    image: dieCastBundleImg,
    category: 'Die Casting Alloys',
  },
  {
    num: '02',
    title: 'Raw Material Supply',
    desc: 'Graded aluminium scrap, silicon, copper & foundry fluxes.',
    image: ingotProductImg,
    category: 'Gravity Casting Alloys',
  },
  {
    num: '03',
    title: 'Custom Smelting',
    desc: 'Bespoke furnace formulations verified by OES spectrometry.',
    image: manufacturingImg,
    category: 'Customized Alloys',
  },
];

const PROGRESS_METRICS = [
  { value: '5000+', label: 'Tons Manufactured' },
  { value: '25+', label: 'Alloy Grades' },
  { value: '99.4%', label: 'Spectro Accuracy' },
  { value: '36+', label: 'Years of Experience' },
];

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Scrap Grading',
    desc: 'Raw aluminium scrap and virgin ingots sorted and weighed to exact batch formulas.',
  },
  {
    num: '02',
    title: 'Furnace Smelting',
    desc: 'Controlled thermal melting, fluxing, and dross skimming for clean molten metal.',
  },
  {
    num: '03',
    title: 'Spectro Analysis',
    desc: 'Every furnace heat verified on our OES spectrometer before mould pouring.',
  },
  {
    num: '04',
    title: 'Ingot Moulding',
    desc: 'Continuous conveyor casting into uniform, slag-free alloy ingot bundles.',
  },
  {
    num: '05',
    title: 'COA & Dispatch',
    desc: 'Heat-wise lab certificates attached with scheduled industrial delivery.',
  },
];

const TECH_CARDS = [
  {
    image: techCastingImg,
    title: 'Automated Ingot Casting',
    desc: 'Continuous conveyor casting lines form uniform, slag-free aluminium alloy ingots with clean surface finish and consistent bundle weights.',
  },
  {
    image: techSpectroImg,
    title: 'OES Spectrometer Testing',
    desc: 'Every furnace heat undergoes real-time optical emission spectrometry to verify Si, Cu, Mg, and Fe tolerances before mould pouring.',
  },
  {
    image: techSmeltingImg,
    title: 'Precision Furnace Smelting',
    desc: 'Controlled induction and rotary furnace melting with automated fluxing and degassing minimizes melt loss and guarantees alloy purity.',
  },
];

export default function Home() {
  const location = useLocation();
  const heroRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Multi-plane scroll parallax transforms
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.12]);
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '52%']);
  const textOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0.2]);
  const fgY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);
  const fgScale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.substring(1);
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <div className="zm-home">
      <main>
        {/* ── 1. Full-Bleed Static Layered Hero with Opening & Scroll Parallax ── */}
        <section id="home" ref={heroRef} className="zm-hero">
          <Navbar embedded />

          {/* Layer 1: Background Foundry Image (slowest scroll parallax) */}
          <motion.div
            className="zm-hero__bg-wrap"
            style={{ y: bgY, scale: bgScale }}
            initial={{ opacity: 0.2, scale: 1.15 }}
            animate={{ opacity: 1, scale: 1.03 }}
            transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <img
              src={heroFoundryBg}
              alt="Zion Metals industrial foundry bay and molten furnace operations"
              className="zm-hero__bg"
            />
          </motion.div>

          <div className="zm-hero__overlay" aria-hidden="true" />

          {/* Layer 2: Bold Mid-Ground Lockup ("ZION METALS" + 2-Line SEO Description) */}
          <motion.div
            className="zm-hero__display"
            style={{ y: textY, opacity: textOpacity }}
          >
            <div className="zm-hero__display-inner">
              <h1 className="zm-hero__display-line">
                <motion.span
                  className="zm-hero__display-zion"
                  initial={{ opacity: 0, y: 34 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                >
                  ZION
                </motion.span>{' '}
                <motion.span
                  className="zm-hero__display-metals"
                  initial={{ opacity: 0, y: 34 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
                >
                  METALS
                </motion.span>
              </h1>
              <motion.span
                className="zm-hero__accent-bar"
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.52, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.p
                className="zm-hero__display-sentence"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.56, ease: [0.16, 1, 0.3, 1] }}
              >
                An ISO-driven aluminium alloy manufacturing company &amp; certified raw material supplier since 1988,
                <br className="zm-hero__sentence-break" />
                delivering OES spectrometer-verified ADC12, LM6, LM24 &amp; A356 ingots alongside graded foundry metals.
              </motion.p>
            </div>
          </motion.div>

          {/* Layer 3: Foreground Ingot Pyramid Cutout in front of text */}
          <motion.div
            className="zm-hero__fg-wrap"
            style={{ y: fgY, scale: fgScale }}
            aria-hidden="true"
            initial={{ opacity: 0, y: 110, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.15, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            <img
              src={heroParallaxFg}
              alt="Precision cast aluminium alloy ingot stack"
              className="zm-hero__fg-cutout"
            />
          </motion.div>

          {/* Subtle bottom scrim to ground hero into dark lower band */}
          <div className="zm-hero__bottom-scrim" aria-hidden="true" />

          {/* Cinematic Opening Shutter & Ember Reveal on Page Load */}
          <motion.div
            className="zm-hero__shutter zm-hero__shutter--top"
            aria-hidden="true"
            initial={{ y: '0%' }}
            animate={{ y: '-105%' }}
            transition={{ duration: 0.85, delay: 0.08, ease: [0.76, 0, 0.24, 1] }}
          />
          <motion.div
            className="zm-hero__shutter zm-hero__shutter--bottom"
            aria-hidden="true"
            initial={{ y: '0%' }}
            animate={{ y: '105%' }}
            transition={{ duration: 0.85, delay: 0.08, ease: [0.76, 0, 0.24, 1] }}
          />
          <motion.div
            className="zm-hero__shutter-line"
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          />
        </section>

        {/* ── 2. Dark Architectural Precision Band (/ 02 · OUR FOCUS) ── */}
        <section className="zm-arch-focus" aria-labelledby="zm-focus-heading">
          <div className="zm-arch-focus__grid">
            <div className="zm-arch-focus__stage">
              <img
                src={heroFactoryImg}
                alt="Zion Metals rotary smelting and ingot casting line"
                className="zm-arch-focus__bg"
              />
              <div className="zm-arch-focus__scrim" aria-hidden="true" />
              <div className="zm-arch-crosshair zm-arch-crosshair--stage" aria-hidden="true">
                <Plus size={14} />
              </div>

              <div className="zm-arch-focus__content">
                <h2 id="zm-focus-heading" className="zm-arch-focus__title">
                  PRECISION
                  <br />
                  IN EVERY
                  <br />
                  DETAIL
                </h2>
                <p className="zm-arch-focus__copy">
                  Controlled furnace smelting.
                  <br />
                  OES chemical accuracy.
                  <br />
                  Certified industrial delivery.
                </p>
                <a href="#how-we-work" className="zm-arch-focus__link">
                  <span>Our approach</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="zm-arch-focus__metrics">
              {PROGRESS_METRICS.map((m) => (
                <div key={m.label} className="zm-arch-metric-row">
                  <div>
                    <span className="zm-arch-metric-val">{m.value}</span>
                    <span className="zm-arch-metric-lbl">{m.label}</span>
                  </div>
                  <span className="zm-arch-metric-dash" aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 3. Light Architectural Solutions Grid (/ 03 · SOLUTIONS) ── */}
        <section id="solutions" className="zm-arch-solutions" aria-labelledby="zm-solutions-heading">
          <div className="zm-container zm-arch-solutions__grid">
            <div className="zm-arch-solutions__intro">
              <h2 id="zm-solutions-heading" className="zm-arch-title">
                SOLUTIONS
                <br />
                FOR FOUNDRY
                <br />
                EXCELLENCE
              </h2>
              <p className="zm-arch-copy">
                From raw scrap grading to precision-smelted aluminium ingots, we deliver reliable
                metallurgical supply across automotive, marine, and engineering foundries.
              </p>
              <Link to="/products/catalogue" className="zm-arch-outline-btn">
                <span>View all solutions</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="zm-arch-cards">
              {SOLUTION_ROWS.map((row) => (
                <Link
                  key={row.num}
                  to="/products/catalogue"
                  state={{ category: row.category }}
                  className="zm-arch-card"
                >
                  <div className="zm-arch-card__top">
                    <span className="zm-arch-card__num">{row.num}</span>
                    <Plus size={14} className="zm-arch-card__plus" />
                  </div>
                  <div className="zm-arch-card__text">
                    <h3>{row.title}</h3>
                    <p>{row.desc}</p>
                    <span className="zm-arch-card__circle" aria-hidden="true">
                      <ArrowRight size={14} />
                    </span>
                  </div>
                  <div className="zm-arch-card__media">
                    <img src={row.image} alt={row.title} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── 4. Chamfered Impact & Process Grid (/ 04 · HOW WE WORK) ── */}
        <section id="how-we-work" className="zm-arch-impact" aria-labelledby="zm-impact-heading">
          <div className="zm-arch-impact__top-grid">
            <div className="zm-arch-impact__photo-col">
              <img
                src={factoryFloorImg}
                alt="Zion Metals casting floor and foundry bays"
                className="zm-arch-impact__photo"
              />
              <div className="zm-arch-impact__photo-scrim" aria-hidden="true" />
              <div className="zm-arch-impact__photo-caption">
                BUILT
                <br />
                FOR A MORE
                <br />
                CAPABLE
                <br />
                FOUNDRY
              </div>
              <div className="zm-arch-impact__diagonal-cut" aria-hidden="true" />
            </div>

            <div className="zm-arch-impact__center">
              <h2 id="zm-impact-heading" className="zm-arch-impact__title">
                ALLOYS
                <br />
                SMELTING
                <br />
                <span className="zm-arch-impact__title-muted">PRECISION</span>
              </h2>
              <p className="zm-arch-copy">
                Every furnace heat moves through strict scrap grading, controlled fluxing, OES
                spectrometer sign-off, and heat-traceable ingot dispatch.
              </p>
              <Link to="/about" className="zm-arch-outline-btn">
                <span>About Zion Metals</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="zm-arch-impact__orange-col">
              <div className="zm-arch-impact__orange-shape">
                <Plus size={18} className="zm-arch-impact__orange-plus" />
                <div className="zm-arch-impact__orange-text">
                  LET&apos;S
                  <br />
                  BUILD
                  <br />
                  WHAT&apos;S
                  <br />
                  NEXT
                </div>
              </div>
            </div>
          </div>

          {/* Crisp 5-Step Architectural Process Bar */}
          <div className="zm-arch-steps-bar">
            <div className="zm-container zm-arch-steps-grid">
              {PROCESS_STEPS.map((step) => (
                <div key={step.num} className="zm-arch-step">
                  <div className="zm-arch-step__head">
                    <span className="zm-arch-step__num">{step.num}</span>
                    <span className="zm-arch-step__tick" aria-hidden="true" />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 5. Technology & Facility Architectural Grid (/ 05 · TECHNOLOGY) ── */}
        <section id="technology" className="zm-arch-tech" aria-labelledby="zm-tech-heading">
          <div className="zm-container">
            <div className="zm-arch-tech__header">
              <h2 id="zm-tech-heading" className="zm-arch-title">
                TECHNOLOGY &amp;
                <br />
                INFRASTRUCTURE
              </h2>
            </div>

            <div className="zm-arch-tech__bento">
              {TECH_CARDS.map((card, idx) => (
                <article key={card.title} className="zm-arch-tech-card">
                  <div className="zm-arch-tech-card__head">
                    <span className="zm-arch-card__num">0{idx + 1}</span>
                    <Plus size={13} className="zm-arch-card__plus" />
                  </div>
                  <div className="zm-arch-tech-card__media">
                    <img src={card.image} alt={card.title} />
                  </div>
                  <div className="zm-arch-tech-card__body">
                    <h3>{card.title}</h3>
                    <p>{card.desc}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="zm-arch-company-row">
              <div className="zm-arch-company-info">
                <h3>ZION METALS MOULDING WORKS</h3>
                <p>
                  Supplying foundries and OEMs with high-purity aluminium alloy ingots and graded raw
                  materials across automotive, marine, and heavy engineering sectors.
                </p>
                <div className="zm-arch-company-pillars">
                  <div>
                    <strong>36+ Years</strong>
                    <span>Alloy smelting heritage</span>
                  </div>
                  <div>
                    <strong>OES Lab</strong>
                    <span>Real-time spectro testing</span>
                  </div>
                  <div>
                    <strong>Full Traceability</strong>
                    <span>Heat-wise COA &amp; dispatch</span>
                  </div>
                </div>
              </div>

              <div className="zm-arch-company-photo">
                <img
                  src={factoryBuildingImg}
                  alt="Zion Metals Moulding Works manufacturing facility"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
