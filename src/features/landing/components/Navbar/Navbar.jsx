import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import zionLogo from '../../../../assets/zion-metals-logo.png';
import './Navbar.css';

const NAV_ITEMS = [
  { label: 'Alloys', href: '/#solutions' },
  { label: 'Our Process', href: '/#how-we-work' },
  { label: 'Technology', href: '/#technology' },
  { label: 'About Us', href: '/about' },
];

export default function Navbar({ embedded = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const triggerSectionClipReveal = (targetId) => {
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    targetEl.classList.remove('zm-section-clip-reveal');
    // Force reflow so consecutive clicks on the same navbar link replay the clip reveal
    void targetEl.offsetWidth;
    targetEl.classList.add('zm-section-clip-reveal');

    const cleanup = () => {
      targetEl.classList.remove('zm-section-clip-reveal');
    };
    targetEl.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, 1000);
  };

  const handleNavClick = (e, href) => {
    e.preventDefault();
    setMenuOpen(false);

    if (href.startsWith('/#')) {
      const targetId = href.substring(2);
      if (location.pathname !== '/') {
        navigate('/');
        window.setTimeout(() => {
          triggerSectionClipReveal(targetId);
        }, 120);
      } else {
        triggerSectionClipReveal(targetId);
      }
    } else {
      navigate(href);
    }
  };

  return (
    <header className={embedded ? 'zm-navbar zm-navbar--embedded' : 'zm-navbar'}>
      <div className={embedded ? 'zm-navbar__inner zm-navbar__inner--embedded' : 'zm-container zm-navbar__inner'}>
        <Link to="/" className="zm-navbar__brand" aria-label="Zion Metals Home">
          <img
            src={zionLogo}
            alt="Zion Metals"
            className="zm-navbar__logo-img"
          />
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

        <div className={embedded ? 'zm-navbar__actions zm-navbar__actions--embedded' : 'zm-navbar__actions'}>
          <Link to="/login" className="zm-navbar__cta">
            Staff Login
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
            Staff Login
            <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
    </header>
  );
}
