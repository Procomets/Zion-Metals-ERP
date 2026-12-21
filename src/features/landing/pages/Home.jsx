import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Award, Cpu, Factory, Flame, Gauge, Layers, Play, Users } from 'lucide-react';
import Navbar from '../components/Navbar/Navbar';
import ingotStackImg from '../assets/premium_aluminium_ingot_stack.png';
import alloyCraneImg from '../assets/alloy-crane-bundle.jpg';
import roboticArmImg from '../assets/robotic-foundry-arm.jpg';
import factoryBuildingImg from '../assets/SRI JYOTHI FACT.png';
import factoryFloorImg from '../assets/Third image.png';
import heroFactoryImg from '../assets/hero-factory.png';
import ingotProductImg from '../assets/ingot-product.png';
import dieCastBundleImg from '../assets/gallery/products_1785953588617.png';
import manufacturingImg from '../assets/manufacturing-process.png';
import techCastingImg from '../assets/gallery/production_1785953682068.png';
import techSpectroImg from '../assets/gallery/quality_1785953600519.png';
import techSmeltingImg from '../assets/gallery/raw_material_1785953667030.png';
import avatar1 from '../../../assets/avatars/avatar_1.jpg';
import avatar2 from '../../../assets/avatars/avatar_2.jpg';
import avatar3 from '../../../assets/avatars/avatar_3.jpg';
import './Home.css';

const SOLUTION_ROWS = [
  {
    num: '01',
    title: 'Die Casting Alloys',
    grades: 'ADC12 · LM24 · A380',
    image: dieCastBundleImg,
    category: 'Die Casting Alloys',
  },
  {
    num: '02',
    title: 'Gravity & Marine Alloys',
    grades: 'LM6 · LM25 · A356',
    image: ingotProductImg,
    category: 'Gravity Casting Alloys',
  },
  {
    num: '03',
    title: 'Custom Alloy Smelting',
    grades: 'Custom Heat · OES Verified',
    image: manufacturingImg,
    category: 'Customized Alloys',
  },
];

const PROGRESS_METRICS = [
  { value: '5000+', label: 'Tons Manufactured', accent: 'sky', Icon: Factory },
  { value: '25+', label: 'Alloy Grades', accent: 'cyan', Icon: Layers },
  { value: '150+', label: 'Industrial Clients', accent: 'indigo', Icon: Users },
  { value: '99.4%', label: 'Spectro Accuracy', accent: 'featured', Icon: Gauge },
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

const TESTIMONIALS = [
  {
    image: avatar1,
    name: 'Ananya Krishnan',
    role: 'Procurement Lead, AutoCast India',
  },
  {
    image: avatar2,
    name: 'Karthik Rajan',
    role: 'Foundry Director, Precision DieTech',
  },
  {
    image: avatar3,
    name: 'Meera Sundaram',
    role: 'Quality Head, Marine Alloys Ltd',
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
  const navigate = useNavigate();
  const [alloyQuery, setAlloyQuery] = useState('');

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

  const handleAlloySearch = (e) => {
    e.preventDefault();
    navigate('/products/catalogue', { state: { search: alloyQuery.trim() } });
  };

  return (
    <div className="zm-home">
      <main>
        {/* ── 1. Hero Banner Card (Full-Screen Viewport with Integrated Notched Navbar) ── */}
        <section id="home" className="zm-hero">
          <div className="zm-hero__frame">
            <div className="zm-hero__card">
              <Navbar embedded />

              <Link to="/login" className="zm-hero__erp-pill">
                Staff Login
                <ArrowUpRight size={14} />
              </Link>

              <img
                src={ingotStackImg}
                alt="Stacked aluminium alloy ingots at Zion Metals"
                className="zm-hero__bg"
              />
              <div className="zm-hero__overlay" />

              <div className="zm-hero__content">
                <h1 className="zm-hero__title">ZION METALS</h1>
                <p className="zm-hero__tagline">Crafting Your Alloy Precision</p>
                <p className="zm-hero__desc">
                  High-purity aluminium and non-ferrous alloy ingots engineered with spectrometer
                  precision, consistent furnace chemistry, and reliable bulk delivery.
                </p>

                <form className="zm-hero__search-widget" onSubmit={handleAlloySearch}>
                  <div className="zm-hero__search-tab">
                    <span>Find Your Alloy Grade</span>
                  </div>
                  <div className="zm-hero__search-body">
                    <input
                      type="text"
                      className="zm-hero__search-input"
                      placeholder="Enter Alloy Code (e.g. ADC12)"
                      value={alloyQuery}
                      onChange={(e) => setAlloyQuery(e.target.value)}
                    />
                    <button type="submit" className="zm-sky-btn zm-hero__search-btn">
                      Explore Alloys
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. Numbered Alloy Solutions ──────────────────────── */}
        <section id="solutions" className="zm-section zm-solutions-section">
          <div className="zm-container zm-solutions__grid">
            <div className="zm-solutions__list">
              {SOLUTION_ROWS.map((row) => (
                <Link
                  key={row.num}
                  to="/products/catalogue"
                  state={{ category: row.category }}
                  className="zm-solutions__row"
                >
                  <div className="zm-solutions__thumb">
                    <img src={row.image} alt={row.title} />
                  </div>
                  <div className="zm-solutions__meta">
                    <div className="zm-solutions__head-line">
                      <span className="zm-solutions__num">{row.num}</span>
                      <span className="zm-solutions__grades">{row.grades}</span>
                    </div>
                    <span className="zm-solutions__name">{row.title}</span>
                  </div>
                  <span className="zm-solutions__arrow-btn" aria-hidden="true">
                    <ArrowUpRight size={17} />
                  </span>
                </Link>
              ))}
            </div>

            <div className="zm-solutions__right">
              <span className="zm-pill-eyebrow">
                <Flame size={13} />
                Precision Metallurgy
              </span>
              <h2 className="zm-heading">
                Alloy Solutions
                <br />
                For Industries to Solve Any{' '}
                <span className="zm-text-sky">Casting Needs</span>
              </h2>
              <p className="zm-copy">
                Foundry reliability starts with clean metallurgy. Zion Metals supplies ADC12, LM6,
                LM4, LM24, LM25, and custom-formulated aluminium ingots with guaranteed element
                consistency across every heat.
              </p>

              <div className="zm-solutions__preview">
                <img
                  src={factoryFloorImg}
                  alt="Zion Metals smelting floor and ingot casting lines"
                />
                <div className="zm-solutions__preview-overlay">
                  <span>36+ Years · ISO Certified Foundry</span>
                  <Link to="/products/catalogue" className="zm-sky-btn">
                    More Info
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Progress & Supply Network ─────────────────────── */}
        <section className="zm-section zm-section--compact">
          <div className="zm-container">
            <div className="zm-progress-card">
              <img
                src={heroFactoryImg}
                alt=""
                aria-hidden="true"
                className="zm-progress-card__bg"
              />
              <div className="zm-progress-card__overlay" aria-hidden="true" />

              <div className="zm-progress__grid">
                <div className="zm-progress__left">
                  <span className="zm-progress__eyebrow">Nationwide Foundry Scale</span>
                  <h2 className="zm-heading zm-heading--white">
                    Let&apos;s See Our{' '}
                    <span className="zm-text-sky-light">Progress</span>
                  </h2>
                  <p className="zm-progress__copy">
                    Over decades of alloy smelting and quality assurance, Zion Metals has scaled
                    production to serve automotive, marine, and heavy engineering foundries
                    nationwide.
                  </p>
                  <Link to="/about" className="zm-sky-btn">
                    More Info
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="zm-progress__metrics">
                  {PROGRESS_METRICS.map((m) => {
                    const IconComp = m.Icon;
                    return (
                      <div
                        key={m.label}
                        className={`zm-progress__metric zm-progress__metric--${m.accent}`}
                      >
                        <span className="zm-progress__metric-icon">
                          <IconComp size={18} />
                        </span>
                        <div>
                          <span className="zm-progress__metric-val">{m.value}</span>
                          <span className="zm-progress__metric-lbl">{m.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Crossed Sky-Blue Ticker Ribbons + Crane Hook ─── */}
        <section id="how-we-work" className="zm-how-section">
          <div className="zm-ribbons" aria-hidden="true">
            <div className="zm-ribbon zm-ribbon--one">
              <span>
                Zion Metals &nbsp;•&nbsp; Alloy Smelting &nbsp;•&nbsp; Spectro Tested &nbsp;•&nbsp;
                Ingot Casting &nbsp;•&nbsp; Bulk Dispatch &nbsp;•&nbsp; Zion Metals &nbsp;•&nbsp;
                Alloy Smelting &nbsp;•&nbsp; Spectro Tested &nbsp;•&nbsp; Ingot Casting &nbsp;•&nbsp;
                Bulk Dispatch
              </span>
            </div>
            <div className="zm-ribbon zm-ribbon--two">
              <span>
                ADC12 &nbsp;•&nbsp; LM6 &nbsp;•&nbsp; LM4 &nbsp;•&nbsp; LM24 &nbsp;•&nbsp; A356
                &nbsp;•&nbsp; Zion Metals &nbsp;•&nbsp; Precision Metallurgy &nbsp;•&nbsp; ADC12
                &nbsp;•&nbsp; LM6 &nbsp;•&nbsp; LM25 &nbsp;•&nbsp; Certified Heats &nbsp;•&nbsp; Zion Metals
              </span>
            </div>
          </div>

          {/* ── 5. How We Work (Hanging Crane + Staggered 01–05 Flow) ─── */}
          <div className="zm-container zm-how">
            <div className="zm-how__top">
              <div className="zm-how__header">
                <h2 className="zm-heading">How We Work</h2>
                <p className="zm-copy">
                  Discover our streamlined foundry process that ensures purity and repeatability at
                  every stage of alloy production.
                </p>
              </div>

              <div className="zm-how__crane-wrap">
                <img
                  src={alloyCraneImg}
                  alt="Crane-lifted aluminium alloy ingot bundle"
                  className="zm-how__centerpiece"
                />
              </div>
            </div>

            <div className="zm-how__flow">
              {/* Curved dashed path connecting 01 → 02 → 03 → 04 → 05 */}
              <svg
                viewBox="0 0 1200 320"
                className="zm-how__flow-svg"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 95 26 Q 210 18 275 112"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 335 128 Q 445 118 515 196"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 595 208 Q 700 182 785 204"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 865 204 Q 965 180 1055 198"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
              </svg>

              <div className="zm-how__steps">
                {PROCESS_STEPS.map((step, index) => (
                  <div
                    key={step.num}
                    className={`zm-how__step zm-how__step--${index + 1}`}
                  >
                    <div className="zm-how__step-head">
                      <span className="zm-how__step-num">{step.num}</span>
                      <span className="zm-how__step-dot" aria-hidden="true" />
                    </div>
                    <h3 className="zm-how__step-title">{step.title}</h3>
                    <p className="zm-how__step-desc">{step.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="zm-how__bottom-ingots">
              <img src={ingotStackImg} alt="Finished aluminium alloy ingot stack" />
            </div>
          </div>
        </section>

        {/* ── 6. Technology & Innovative Foundry Solutions ─────── */}
        <section id="technology" className="zm-tech" aria-labelledby="zm-tech-heading">
          <div className="zm-container">
            <div className="zm-tech__top">
              <div className="zm-tech__intro">
                <h2 id="zm-tech-heading" className="zm-tech__title">
                  Technology
                </h2>
                <p className="zm-tech__subtitle">&amp; Innovative Foundry Solutions</p>
                <p className="zm-tech__desc">
                  Precision aluminium alloy smelting and automated ingot casting engineered with{' '}
                  <strong>optical emission spectrometry</strong>, controlled induction furnaces,
                  and strict metallurgical repeatability.
                </p>
              </div>

              <div className="zm-tech__arm-wrap" aria-hidden="true">
                <img
                  src={roboticArmImg}
                  alt=""
                  className="zm-tech__arm"
                />
              </div>
            </div>

            <div className="zm-tech__cards">
              {TECH_CARDS.map((card) => (
                <article key={card.title} className="zm-tech-card">
                  <div className="zm-tech-card__media">
                    <img src={card.image} alt={card.title} />
                  </div>
                  <div className="zm-tech-card__body">
                    <h3>{card.title}</h3>
                    <p>{card.desc}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── 7. Company Highlight & Pillars ───────────────────── */}
        <section className="zm-certs-section" aria-labelledby="zm-company-heading">
          <div className="zm-company-split">
            <div className="zm-company-split__left">
              <div className="zm-company-split__inner">
                <h2 id="zm-company-heading">ZION METALS MOULDING WORKS</h2>
                <p>
                  Since 1988, we have supplied foundries and OEMs with high-purity aluminium alloy
                  ingots at competitive value. A reliable manufacturing partner for ADC12, LM6,
                  LM24, LM25, and custom alloys serving automotive, marine, and engineering
                  industries.
                </p>
              </div>
            </div>

            <div className="zm-company-split__right">
              <img
                src={factoryBuildingImg}
                alt="Zion Metals Moulding Works manufacturing facility"
              />
            </div>
          </div>

          <div className="zm-container">
            <div className="zm-company-pillars">
              <div className="zm-pillar-card">
                <span className="zm-pillar-card__icon">
                  <Award size={22} />
                </span>
                <div>
                  <h3>Experience</h3>
                  <p>36+ years of alloy smelting</p>
                </div>
              </div>

              <div className="zm-pillar-card">
                <span className="zm-pillar-card__icon">
                  <Users size={22} />
                </span>
                <div>
                  <h3>Team</h3>
                  <p>Metallurgy &amp; foundry specialists</p>
                </div>
              </div>

              <div className="zm-pillar-card">
                <span className="zm-pillar-card__icon">
                  <Cpu size={22} />
                </span>
                <div>
                  <h3>State of the art</h3>
                  <p>OES spectro &amp; furnace equipment</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 8. Trusted Testimonials (Sky-Blue Container) ─────── */}
        <section className="zm-section">
          <div className="zm-container">
            <div className="zm-centered-header">
              <h2 className="zm-heading">Over 150+ Foundries Trust Us</h2>
              <p className="zm-copy">
                Partnering with automotive, die-casting, and industrial OEMs with consistent alloy
                chemistry and dependable schedules.
              </p>
            </div>

            <div className="zm-trust-box">
              <div className="zm-trust-grid">
                {TESTIMONIALS.map((t) => (
                  <div key={t.name} className="zm-trust-card">
                    <img src={t.image} alt={t.name} className="zm-trust-card__img" />
                    <div className="zm-trust-card__overlay" />
                    <div className="zm-trust-card__footer">
                      <div>
                        <h4>{t.name}</h4>
                        <span>{t.role}</span>
                      </div>
                      <span className="zm-trust-card__play" aria-hidden="true">
                        <Play size={12} fill="currentColor" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="zm-trust-box__cta">
                <Link to="/products/catalogue" className="zm-white-pill">
                  Explore Alloy Catalogue
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
