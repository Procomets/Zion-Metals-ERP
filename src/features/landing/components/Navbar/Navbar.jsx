import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import './Navbar.css';

const NAV_ITEMS = [
  { label: 'Alloys', href: '/#solutions' },
  { label: 'Our Process', href: '/#how-we-work' },
  { label: 'Insights', href: '/#insights' },
  { label: 'About Us', href: '/about' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavClick = (e, href) => {
    e.preventDefault();
    setMenuOpen(false);

    if (href.startsWith('/#')) {
      const targetId = href.substring(2);
      if (location.pathname !== '/') {
        navigate('/');
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate(href);
    }
  };

  return (
    <header className="zm-navbar">
      <div className="zm-container zm-navbar__inner">
        <Link to="/" className="zm-navbar__brand" aria-label="Zion Metals Home">
          <div className="zm-navbar__logo-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
              <rect x="3" y="6" width="11" height="7" rx="2" stroke="#0EA5E9" strokeWidth="2.2" />
              <rect x="14" y="15" width="11" height="7" rx="2" stroke="#0284C7" strokeWidth="2.2" />
              <path d="M9 13V17.5C9 18.3 9.7 19 10.5 19H14" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="zm-navbar__wordmark">
            <span className="zm-navbar__title">ZION</span>
            <span className="zm-navbar__subtitle">METALS</span>
          </div>
        </Link>

        <nav className="zm-navbar__links" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="zm-navbar__link"
              onClick={(e) => handleNavClick(e, item.href)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="zm-navbar__actions">
          <Link to="/login" className="zm-navbar__cta">
            ERP Login
            <ArrowUpRight size={14} />
          </Link>

          <button
            type="button"
            className="zm-navbar__toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="zm-navbar__mobile">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="zm-navbar__mobile-link"
              onClick={(e) => handleNavClick(e, item.href)}
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/login"
            className="zm-navbar__cta zm-navbar__mobile-cta"
            onClick={() => setMenuOpen(false)}
          >
            ERP Login
            <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
    </header>
  );
}
