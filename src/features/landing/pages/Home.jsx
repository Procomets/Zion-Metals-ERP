import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Play } from 'lucide-react';
import Navbar from '../components/Navbar/Navbar';
import ingotStackImg from '../assets/premium_aluminium_ingot_stack.png';
import alloyCraneImg from '../assets/alloy-crane-bundle.jpg';
import ingotProductImg from '../assets/ingot-product.png';
import manufacturingImg from '../assets/manufacturing-process.png';
import qualityImg from '../assets/quality-inspection.png';
import warehouseImg from '../assets/gallery/warehouse_1785953558354.png';
import avatar1 from '../../../assets/avatars/avatar_1.jpg';
import avatar2 from '../../../assets/avatars/avatar_2.jpg';
import avatar3 from '../../../assets/avatars/avatar_3.jpg';
import './Home.css';

const SOLUTION_ROWS = [
  { num: '01', title: 'Die Casting Alloys', category: 'Die Casting Alloys' },
  { num: '02', title: 'Gravity & Marine Alloys', category: 'Gravity Casting Alloys' },
  { num: '03', title: 'Custom Alloy Smelting', category: 'Customized Alloys' },
];

const PROGRESS_METRICS = [
  { value: '5000+', label: 'Tons Manufactured' },
  { value: '25+', label: 'Alloy Grades' },
  { value: '150+', label: 'Industrial Clients' },
  { value: '99.4%', label: 'Spectro Accuracy' },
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

const INSIGHTS = [
  {
    image: manufacturingImg,
    title: 'OES Spectrometry: Guaranteeing Element Precision in Every Heat',
  },
  {
    image: qualityImg,
    title: 'Reducing Melt Loss & Porosity in Secondary Aluminium Die Casting',
  },
  {
    image: warehouseImg,
    title: 'Heat-Wise Traceability from Raw Scrap Inward to Ingot Dispatch',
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
      <Navbar />

      <main>
        {/* ── 1. Hero Banner Card ──────────────────────────────── */}
        <section id="home" className="zm-hero">
          <div className="zm-container">
            <div className="zm-hero__card">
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

                <form className="zm-hero__search-box" onSubmit={handleAlloySearch}>
                  <div className="zm-hero__search-label">
                    <span>Find Your Alloy Grade</span>
                    <input
                      type="text"
                      placeholder="Enter Alloy Code (e.g. ADC12, LM6)"
                      value={alloyQuery}
                      onChange={(e) => setAlloyQuery(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="zm-sky-btn">
                    Explore Alloys
                    <ArrowUpRight size={14} />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. Numbered Alloy Solutions ──────────────────────── */}
        <section id="solutions" className="zm-section">
          <div className="zm-container zm-solutions__grid">
            <div className="zm-solutions__list">
              {SOLUTION_ROWS.map((row) => (
                <Link
                  key={row.num}
                  to="/products/catalogue"
                  state={{ category: row.category }}
                  className="zm-solutions__row"
                >
                  <span className="zm-solutions__num">{row.num}</span>
                  <span className="zm-solutions__name">{row.title}</span>
                  <ArrowUpRight size={18} className="zm-solutions__arrow" />
                </Link>
              ))}
            </div>

            <div className="zm-solutions__right">
              <h2 className="zm-heading">
                Alloy Solutions
                <br />
                For Industries to Solve Any
                <br />
                Casting Needs
              </h2>
              <p className="zm-copy">
                Foundry reliability starts with clean metallurgy. Zion Metals supplies ADC12, LM6,
                LM4, LM24, LM25, and custom-formulated aluminium ingots with guaranteed element
                consistency across every heat.
              </p>
              <Link to="/products/catalogue" className="zm-sky-btn">
                More Info
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        {/* ── 3. Progress & Supply Network ─────────────────────── */}
        <section className="zm-section zm-section--compact">
          <div className="zm-container zm-progress__grid">
            <div className="zm-progress__left">
              <h2 className="zm-heading">Let&apos;s See Our Progress</h2>
              <p className="zm-copy">
                Over decades of alloy smelting and quality assurance, Zion Metals has scaled
                production to serve automotive, marine, and heavy engineering foundries nationwide.
              </p>
              <Link to="/about" className="zm-sky-btn">
                More Info
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="zm-progress__map-wrap">
              {/* Subtle dotted supply network SVG background */}
              <svg viewBox="0 0 560 220" className="zm-progress__map-svg" aria-hidden="true">
                <g fill="#E2E8F0">
                  <circle cx="90" cy="60" r="3" /><circle cx="115" cy="52" r="3" /><circle cx="138" cy="68" r="3" />
                  <circle cx="160" cy="84" r="3" /><circle cx="130" cy="96" r="3" /><circle cx="152" cy="118" r="3" />
                  <circle cx="240" cy="58" r="3" /><circle cx="268" cy="48" r="3" /><circle cx="290" cy="64" r="3" />
                  <circle cx="315" cy="82" r="3" /><circle cx="272" cy="92" r="3" /><circle cx="298" cy="115" r="3" />
                  <circle cx="365" cy="74" r="3" /><circle cx="395" cy="62" r="3" /><circle cx="425" cy="85" r="3" />
                  <circle cx="450" cy="108" r="3" /><circle cx="410" cy="126" r="3" /><circle cx="468" cy="146" r="3" />
                  <circle cx="215" cy="142" r="3" /><circle cx="332" cy="148" r="3" /><circle cx="184" cy="162" r="3" />
                </g>
                <path
                  d="M140 85 Q240 40 340 105 T455 135"
                  fill="none"
                  stroke="#BAE6FD"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <circle cx="340" cy="105" r="14" fill="rgba(14, 165, 233, 0.16)" />
                <circle cx="340" cy="105" r="6" fill="#0EA5E9" />
              </svg>

              <div className="zm-progress__metrics">
                {PROGRESS_METRICS.map((m) => (
                  <div key={m.label} className="zm-progress__metric">
                    <span className="zm-progress__metric-val">{m.value}</span>
                    <span className="zm-progress__metric-lbl">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Crossed Sky-Blue Ticker Ribbons ───────────────── */}
        <div className="zm-ribbons" aria-hidden="true">
          <div className="zm-ribbon zm-ribbon--one">
            <span>
              Zion Metals &nbsp;•&nbsp; Alloy Smelting &nbsp;•&nbsp; Spectro Tested &nbsp;•&nbsp;
              Ingot Casting &nbsp;•&nbsp; Bulk Dispatch &nbsp;•&nbsp; Zion Metals &nbsp;•&nbsp;
              Alloy Smelting &nbsp;•&nbsp; Spectro Tested &nbsp;•&nbsp; Ingot Casting
            </span>
          </div>
          <div className="zm-ribbon zm-ribbon--two">
            <span>
              ADC12 &nbsp;•&nbsp; LM6 &nbsp;•&nbsp; LM4 &nbsp;•&nbsp; LM24 &nbsp;•&nbsp; A356
              &nbsp;•&nbsp; Zion Metals &nbsp;•&nbsp; Precision Metallurgy &nbsp;•&nbsp; ADC12
              &nbsp;•&nbsp; LM6 &nbsp;•&nbsp; LM25 &nbsp;•&nbsp; Certified Heats
            </span>
          </div>
        </div>

        {/* ── 5. How We Work (Crane-Lifted Alloy Ingot Bundle) ─── */}
        <section id="how-we-work" className="zm-section zm-how">
          <div className="zm-container">
            <div className="zm-how__header">
              <h2 className="zm-heading">How We Work</h2>
              <p className="zm-copy">
                Discover our streamlined foundry process that ensures purity and repeatability at
                every stage of alloy production.
              </p>
            </div>

            <div className="zm-how__stage">
              <img
                src={alloyCraneImg}
                alt="Crane-lifted aluminium alloy ingot bundle"
                className="zm-how__centerpiece"
              />
              <svg viewBox="0 0 1100 120" className="zm-how__arc" aria-hidden="true">
                <path
                  d="M 40 20 Q 550 115 1060 20"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
              </svg>
            </div>

            <div className="zm-how__steps">
              {PROCESS_STEPS.map((step) => (
                <div key={step.num} className="zm-how__step">
                  <span className="zm-how__step-num">{step.num}</span>
                  <h3 className="zm-how__step-title">{step.title}</h3>
                  <p className="zm-how__step-desc">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="zm-how__bottom-ingots">
              <img src={ingotProductImg} alt="Finished aluminium alloy ingots" />
            </div>
          </div>
        </section>

        {/* ── 6. Sky-Blue ERP Showcase Banner ──────────────────── */}
        <section className="zm-section zm-section--compact">
          <div className="zm-container">
            <div className="zm-banner">
              <div className="zm-banner__left">
                <span className="zm-banner__eyebrow">Zion Metals Digital</span>
                <h2 className="zm-banner__title">
                  Smart Foundry &amp;
                  <br />
                  ERP Portal
                </h2>
                <p className="zm-banner__desc">
                  Track furnace heats, QC spectrometer reports, warehouse scrap, and ingot dispatches
                  in real time.
                </p>
                <div className="zm-banner__pills">
                  <Link to="/login" className="zm-dark-pill">
                    Open ERP Portal
                    <ArrowUpRight size={14} />
                  </Link>
                  <Link to="/products/catalogue" className="zm-dark-pill zm-dark-pill--outline">
                    Alloy Specs
                  </Link>
                </div>
              </div>

              <div className="zm-banner__center">
                <div className="zm-banner__ingot-card">
                  <img src={ingotStackImg} alt="Zion Metals alloy ingots" />
                  <div className="zm-banner__ingot-badge">
                    <span>ZION METALS</span>
                    <small>CERTIFIED ALLOYS</small>
                  </div>
                </div>
              </div>

              <div className="zm-banner__phone">
                <div className="zm-phone-frame">
                  <div className="zm-phone-notch" />
                  <div className="zm-phone-body">
                    <span className="zm-phone-kicker">Live Heat Status</span>
                    <strong>ADC12 · Batch #408</strong>
                    <div className="zm-phone-row">
                      <CheckCircle2 size={14} />
                      <span>Spectro Verified (99.4%)</span>
                    </div>
                    <div className="zm-phone-stat">
                      <span>Ready for Dispatch</span>
                      <b>24.5 MT</b>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 7. Latest Insights ───────────────────────────────── */}
        <section id="insights" className="zm-section">
          <div className="zm-container">
            <div className="zm-centered-header">
              <h2 className="zm-heading">Latest Insights</h2>
              <p className="zm-copy">
                Sharing technical highlights from our melting floor, spectrometer lab, and alloy
                engineering operations.
              </p>
            </div>

            <div className="zm-insights__grid">
              {INSIGHTS.map((item) => (
                <article key={item.title} className="zm-insight-card">
                  <div className="zm-insight-card__img-wrap">
                    <img src={item.image} alt={item.title} />
                  </div>
                  <h3>{item.title}</h3>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── 8. Trusted Testimonials (Sky-Blue Container) ─────── */}
        <section className="zm-section zm-section--compact">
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
