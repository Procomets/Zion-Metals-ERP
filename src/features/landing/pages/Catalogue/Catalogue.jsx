import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Plus, Search, X } from 'lucide-react';
import Navbar from '../../components/Navbar/Navbar';
import { alloys } from '../../data/alloys';
import './Catalogue.css';

const CATEGORIES = [
  'All',
  'Die Casting Alloys',
  'Gravity Casting Alloys',
  'Automotive Alloys',
  'Engineering Alloys',
  'Customized Alloys',
];

export default function Catalogue() {
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAlloy, setSelectedAlloy] = useState(null);

  const initialCategory = location.state?.category || 'All';
  const [activeCategory, setActiveCategory] = useState(initialCategory);

  useEffect(() => {
    if (location.state?.category) {
      setActiveCategory(location.state.category);
    }
  }, [location.state?.category]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const filteredAlloys = useMemo(() => {
    return alloys.filter((alloy) => {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        alloy.name.toLowerCase().includes(searchLower) ||
        alloy.badge.toLowerCase().includes(searchLower) ||
        alloy.description.toLowerCase().includes(searchLower) ||
        alloy.properties.some((p) => p.toLowerCase().includes(searchLower)) ||
        alloy.applications.some((a) => a.toLowerCase().includes(searchLower));

      let matchesCategory = true;
      if (activeCategory !== 'All') {
        const catLower = activeCategory.toLowerCase().replace(' alloys', '');
        matchesCategory =
          alloy.badge.toLowerCase().includes(catLower) ||
          alloy.description.toLowerCase().includes(catLower) ||
          alloy.applications.some((a) => a.toLowerCase().includes(catLower)) ||
          alloy.properties.some((p) => p.toLowerCase().includes(catLower));
      }

      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, activeCategory]);

  return (
    <div className="zm-catalogue-page">
      <Navbar />

      <main className="zm-catalogue__main">
        {/* ── Header Band ── */}
        <section className="zm-catalogue-hero" aria-labelledby="catalogue-heading">
          <div className="zm-container">
            <div className="zm-catalogue__nav-row">
              <Link to="/#solutions" className="zm-catalogue__back-link">
                <ArrowLeft size={14} />
                <span>Back to Solutions</span>
              </Link>
              <span className="zm-catalogue__count">
                {filteredAlloys.length} OF {alloys.length} GRADES
              </span>
            </div>

            <div className="zm-catalogue-hero__grid">
              <h1 id="catalogue-heading" className="zm-catalogue__title">
                ALLOY <span className="zm-catalogue__accent">CATALOGUE</span>
              </h1>
              <p className="zm-catalogue__subtitle">
                Precision-smelted aluminium alloys for die casting, automotive, marine, and heavy
                engineering applications — OES spectrometer verified on every heat.
              </p>
            </div>
          </div>
        </section>

        {/* ── Filter & Grid Band ── */}
        <section className="zm-catalogue-body">
          <div className="zm-container">
            <div className="zm-catalogue__controls">
              <div className="zm-catalogue__search-wrapper">
                <Search size={17} className="zm-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="zm-catalogue__search"
                  placeholder="Search by alloy code, application, or property..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="zm-catalogue__filters" role="tablist" aria-label="Alloy categories">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`zm-filter-pill ${activeCategory === cat ? 'is-active' : ''}`}
                    onClick={() => setActiveCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="zm-catalogue__grid">
              {filteredAlloys.length > 0 ? (
                filteredAlloys.map((alloy, index) => (
                  <article key={alloy.id} className="zm-alloy-card">
                    <div className="zm-alloy-card__top">
                      <span className="zm-alloy-card__num">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="zm-alloy-card__top-right">
                        <span className="zm-alloy-card__badge">{alloy.badge}</span>
                        <Plus size={13} className="zm-alloy-card__plus" />
                      </div>
                    </div>

                    <div className="zm-alloy-card__header">
                      <h2 className="zm-alloy-card__name">{alloy.name}</h2>
                      <p className="zm-alloy-card__desc">{alloy.description}</p>
                    </div>

                    <div className="zm-alloy-card__spec-bar">
                      <div>
                        <span>COMPOSITION</span>
                        <strong>{alloy.composition}</strong>
                      </div>
                      <div>
                        <span>STANDARD</span>
                        <strong>{alloy.standard}</strong>
                      </div>
                    </div>

                    <div className="zm-alloy-card__body">
                      <span className="zm-section-title">APPLICATIONS</span>
                      <p className="zm-section-text">{alloy.applications.slice(0, 3).join(' · ')}</p>
                    </div>

                    <div className="zm-alloy-card__footer">
                      <button
                        type="button"
                        className="zm-alloy-card__cta"
                        onClick={() => setSelectedAlloy(alloy)}
                      >
                        <span>View Specifications</span>
                        <span className="zm-alloy-card__arrow" aria-hidden="true">
                          <ArrowRight size={14} />
                        </span>
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="zm-catalogue__empty">
                  <p>No alloys found matching your search criteria.</p>
                  <button
                    type="button"
                    className="zm-reset-btn"
                    onClick={() => {
                      setSearchTerm('');
                      setActiveCategory('All');
                    }}
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* ── Architectural Specification Modal ── */}
      {selectedAlloy && (
        <div
          className="zm-cat-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zm-alloy-modal-title"
          onClick={() => setSelectedAlloy(null)}
        >
          <div className="zm-cat-modal" onClick={(e) => e.stopPropagation()}>
            <div className="zm-cat-modal__head">
              <div>
                <span className="zm-alloy-card__badge">{selectedAlloy.badge}</span>
                <h2 id="zm-alloy-modal-title">{selectedAlloy.fullTitle}</h2>
              </div>
              <button
                type="button"
                className="zm-cat-modal__close"
                aria-label="Close specifications"
                onClick={() => setSelectedAlloy(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="zm-cat-modal__specs">
              <div>
                <span>COMPOSITION</span>
                <strong>{selectedAlloy.composition}</strong>
              </div>
              <div>
                <span>STANDARD</span>
                <strong>{selectedAlloy.standard}</strong>
              </div>
            </div>

            <div className="zm-cat-modal__section">
              <h3>KEY PROPERTIES</h3>
              <ul>
                {selectedAlloy.properties.map((prop) => (
                  <li key={prop}>{prop}</li>
                ))}
              </ul>
            </div>

            <div className="zm-cat-modal__section">
              <h3>INDUSTRIAL APPLICATIONS</h3>
              <ul>
                {selectedAlloy.applications.map((app) => (
                  <li key={app}>{app}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
