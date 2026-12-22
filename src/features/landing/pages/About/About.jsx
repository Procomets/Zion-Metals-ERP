import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus } from 'lucide-react';
import Navbar from '../../components/Navbar/Navbar';
import factoryImage from '../../assets/SRI JYOTHI FACT.png';
import './About.css';

const MILESTONES = [
  {
    year: '1988',
    label: 'Foundation',
    details: [
      'Zion Metals Established',
      'Aluminium Alloy Manufacturing Begins',
      'Chennai Manufacturing Facility',
    ],
  },
  {
    year: '2000',
    label: 'Expansion',
    details: [
      'Production Capacity Increased',
      'New Industrial Customers',
      'Expanded Supply Network',
    ],
  },
  {
    year: '2012',
    label: 'Modernization',
    details: [
      'Advanced Furnace Technology',
      'OES Spectrometer Quality Control',
      'Improved Manufacturing Efficiency',
    ],
  },
  {
    year: '2025',
    label: 'Sustainability',
    details: [
      'Eco-Friendly Manufacturing',
      'Higher Furnace Energy Efficiency',
      'Responsible Scrap Recycling',
    ],
  },
  {
    year: 'Today',
    label: 'Industry Leader',
    details: [
      '36+ Years of Metallurgy',
      'Premium Aluminium Alloy Ingots',
      'Trusted by 150+ Industrial OEMs',
    ],
  },
];

const OVERVIEW_PILLARS = [
  {
    num: '01',
    title: '36+ Years of Excellence',
    subtitle: 'Continuous alloy smelting heritage since 1988',
  },
  {
    num: '02',
    title: 'Premium Alloy Grades',
    subtitle: 'ADC12, LM6, LM24, A356 & custom industrial ingots',
  },
  {
    num: '03',
    title: 'OES Quality Assurance',
    subtitle: 'Every furnace heat spectrometer-verified before dispatch',
  },
  {
    num: '04',
    title: 'Trusted OEM Partner',
    subtitle: 'Supplying automotive, marine & engineering foundries',
  },
];

export default function About() {
  const timelineRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [activeMilestones, setActiveMilestones] = useState([false, false, false, false, false]);
  const [hasAnimated, setHasAnimated] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(4);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true);
          setProgress(100);

          const totalDuration = 1600;
          const stepDuration = totalDuration / (MILESTONES.length - 1);

          for (let i = 0; i < MILESTONES.length; i += 1) {
            setTimeout(() => {
              setActiveMilestones((prev) => {
                const next = [...prev];
                next[i] = true;
                return next;
              });
            }, i * stepDuration);
          }
        }
      },
      { threshold: 0.25 }
    );

    const currentEl = timelineRef.current;
    if (currentEl) {
      observer.observe(currentEl);
    }

    return () => {
      if (currentEl) observer.unobserve(currentEl);
    };
  }, [hasAnimated]);

  return (
    <div className="zm-about-page">
      <Navbar />

      <main className="zm-about__main">
        {/* ── 1. Architectural White Hero Header ── */}
        <section className="zm-about-hero" aria-labelledby="about-hero-heading">
          <div className="zm-container zm-about-hero__grid">
            <div>
              <h1 id="about-hero-heading" className="zm-about-hero__title">
                OUR LEGACY OF
                <br />
                <span className="zm-about-hero__accent">ALUMINIUM EXCELLENCE</span>
              </h1>
            </div>

            <div className="zm-about-hero__right">
              <p className="zm-about-hero__desc">
                For more than 36 years, Zion Metals Moulding Works has manufactured precision
                aluminium alloy ingots and supplied graded raw materials — setting benchmarks for
                chemical consistency, furnace control, and dependable industrial delivery.
              </p>
              <Link to="/products/catalogue" className="zm-about-outline-btn">
                <span>Explore Alloy Catalogue</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        {/* ── 2. Architectural Company Overview & 4 Pillars ── */}
        <section className="zm-about-overview" aria-labelledby="about-overview-heading">
          <div className="zm-container zm-about-overview__grid">
            <div className="zm-about-overview__left">
              <h2 id="about-overview-heading" className="zm-about-overview__title">
                MANUFACTURING PRECISION SINCE 1988
              </h2>
              <p className="zm-about-overview__text">
                Established with a vision to deliver consistent metallurgy, Zion Metals Moulding Works
                combines modern smelting furnaces, optical emission spectrometry, and disciplined scrap
                grading. Today, our ingots and raw materials support automotive, marine, electrical,
                and heavy engineering foundries across India.
              </p>

              <div className="zm-about-pillars">
                {OVERVIEW_PILLARS.map((item) => (
                  <div key={item.num} className="zm-about-pillar-card">
                    <div className="zm-about-pillar-card__head">
                      <span className="zm-about-pillar-card__num">{item.num}</span>
                      <Plus size={13} className="zm-about-pillar-card__plus" />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.subtitle}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="zm-about-overview__media">
              <img
                src={factoryImage}
                alt="Zion Metals Moulding Works manufacturing facility"
                className="zm-about-overview__img"
              />
              <div className="zm-about-overview__caption">
                <strong>ZION METALS MOULDING WORKS</strong>
                <span>CHENNAI · INDUSTRIAL FOUNDRY FACILITY</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Dark Architectural Manufacturing Timeline ── */}
        <section className="zm-about-journey" aria-labelledby="about-journey-heading">
          <div className="zm-container">
            <div className="zm-about-journey__header">
              <h2 id="about-journey-heading" className="zm-about-journey__title">
                OUR MANUFACTURING JOURNEY
              </h2>
              <p className="zm-about-journey__subtitle">
                A legacy forged through disciplined smelting, spectrometry verification, and
                continuous industrial growth.
              </p>
            </div>

            <div className="zm-about-timeline" ref={timelineRef}>
              <div className="zm-about-timeline__track" aria-hidden="true" />
              <div
                className="zm-about-timeline__progress"
                style={{ '--progress': `${progress}%` }}
                aria-hidden="true"
              />

              {MILESTONES.map((milestone, index) => {
                const isSelected = selectedIndex === index;
                return (
                  <button
                    key={milestone.year}
                    type="button"
                    className={`zm-about-timeline__item ${activeMilestones[index] ? 'is-active' : ''} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    onMouseEnter={() => setSelectedIndex(index)}
                    onFocus={() => setSelectedIndex(index)}
                    onClick={() => setSelectedIndex(index)}
                  >
                    <span className="zm-about-timeline__dot" />
                    <span className="zm-about-timeline__year">{milestone.year}</span>
                    <span className="zm-about-timeline__label">{milestone.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="zm-about-milestone-panel">
              <div className="zm-about-milestone-panel__head">
                <span className="zm-about-milestone-panel__year">
                  {MILESTONES[selectedIndex].year}
                </span>
                <h3>{MILESTONES[selectedIndex].label}</h3>
              </div>
              <ul className="zm-about-milestone-panel__list">
                {MILESTONES[selectedIndex].details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
