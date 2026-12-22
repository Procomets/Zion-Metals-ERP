import { Link, useLocation, useNavigate } from 'react-router-dom';
import zionLogo from '../../../../assets/zion-metals-logo.png';
import './Footer.css';

export default function Footer() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleScrollLink = (e, href) => {
    e.preventDefault();
    const targetId = href.replace('/#', '');
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="zm-footer-shell" id="contact">
      <div className="zm-footer">
        <div className="zm-container zm-footer__inner">
          {/* Top Brand + 4 Link Columns */}
          <div className="zm-footer__top">
            <div className="zm-footer__brand-col">
              <Link to="/" className="zm-footer__brand" aria-label="Zion Metals Home">
                <img src={zionLogo} alt="Zion Metals" className="zm-footer__logo-img" />
              </Link>
              <p className="zm-footer__tagline">
                Zion Metals is a premier aluminium alloy manufacturer supplying precision-tested
                ADC12, LM6, and custom ingots nationwide since 1988.
              </p>
            </div>

            <div className="zm-footer__cols">
              <div className="zm-footer__col">
                <h3>Quick link</h3>
                <ul>
                  <li>
                    <a href="/#home" onClick={(e) => handleScrollLink(e, '/#home')}>
                      Home
                    </a>
                  </li>
                  <li>
                    <a href="/#solutions" onClick={(e) => handleScrollLink(e, '/#solutions')}>
                      Alloys
                    </a>
                  </li>
                  <li>
                    <a href="/#how-we-work" onClick={(e) => handleScrollLink(e, '/#how-we-work')}>
                      Our Process
                    </a>
                  </li>
                  <li>
                    <a href="/#technology" onClick={(e) => handleScrollLink(e, '/#technology')}>
                      Technology
                    </a>
                  </li>
                </ul>
              </div>

              <div className="zm-footer__col">
                <h3>Company</h3>
                <ul>
                  <li>
                    <Link to="/about">About Us</Link>
                  </li>
                  <li>
                    <Link to="/products/catalogue">Alloy Catalogue</Link>
                  </li>
                  <li>
                    <Link to="/login">Staff Login</Link>
                  </li>
                  <li>
                    <a href="mailto:sales@zionmetals.in">Contact Us</a>
                  </li>
                </ul>
              </div>

              <div className="zm-footer__col">
                <h3>Alloys</h3>
                <ul>
                  <li>
                    <Link to="/products/catalogue" state={{ category: 'Die Casting Alloys' }}>
                      Die Casting
                    </Link>
                  </li>
                  <li>
                    <Link to="/products/catalogue" state={{ category: 'Gravity Casting Alloys' }}>
                      Gravity &amp; Marine
                    </Link>
                  </li>
                  <li>
                    <Link to="/products/catalogue" state={{ category: 'Automotive Alloys' }}>
                      Automotive
                    </Link>
                  </li>
                  <li>
                    <Link to="/products/catalogue" state={{ category: 'Customized Alloys' }}>
                      Custom Smelting
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="zm-footer__col">
                <h3>Connect</h3>
                <ul>
                  <li>
                    <a href="mailto:sales@zionmetals.in">sales@zionmetals.in</a>
                  </li>
                  <li>
                    <a href="tel:+919551798698">+91 95517 98698</a>
                  </li>
                  <li>
                    <a href="tel:+914426581016">+91 44 2658 1016</a>
                  </li>
                  <li>
                    <span>Industrial Zone, India</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Middle Copyright & Meta Row */}
          <div className="zm-footer__meta">
            <span>© {new Date().getFullYear()} Zion Metals Moulding Works. All rights reserved.</span>
            <span>Alloy Smelting · Spectro Tested · Bulk Supply</span>
          </div>

          {/* Giant Faded Display Wordmark */}
          <div className="zm-footer__wordmark" aria-hidden="true">
            ZION METALS
          </div>
        </div>
      </div>
    </footer>
  );
}
