import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Globe, Mail, MapPin, Phone } from 'lucide-react';
import ingotStackImg from '../../assets/premium_aluminium_ingot_stack.png';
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
    <footer className="zm-footer" id="contact">
      <div className="zm-container zm-footer__top">
        <div className="zm-footer__connect">
          <h2 className="zm-footer__connect-title">
            Connect With
            <br />
            Us
            <span className="zm-footer__arrow-badge" aria-hidden="true">
              <ArrowUpRight size={13} />
            </span>
          </h2>

          <div className="zm-footer__socials">
            <a href="#home" aria-label="Website"><Globe size={15} /></a>
            <a href="tel:+919551798698" aria-label="Phone"><Phone size={15} /></a>
            <a href="#contact" aria-label="Location"><MapPin size={15} /></a>
            <a href="mailto:sales@zionmetals.in" aria-label="Email"><Mail size={15} /></a>
          </div>

          <div className="zm-footer__email-block">
            <span>Or email us at:</span>
            <a href="mailto:sales@zionmetals.in">sales@zionmetals.in</a>
          </div>
        </div>

        <div className="zm-footer__col">
          <h3>Menu</h3>
          <ul>
            <li><Link to="/about">About Us</Link></li>
            <li><a href="/#solutions" onClick={(e) => handleScrollLink(e, '/#solutions')}>Alloys</a></li>
            <li><a href="/#how-we-work" onClick={(e) => handleScrollLink(e, '/#how-we-work')}>Our Process</a></li>
            <li><Link to="/products/catalogue">Alloy Catalogue</Link></li>
            <li><Link to="/login">ERP Login</Link></li>
          </ul>
        </div>

        <div className="zm-footer__col">
          <h3>Foundry &amp; Office</h3>
          <p>
            Zion Metals Foundry Estate,
            <br />
            Industrial Metal Zone, India
          </p>
          <p className="zm-footer__phone">
            +91 95517 98698
            <br />
            +91 44 2658 1016
          </p>
        </div>
      </div>

      {/* Bottom Alloy Ingot Backdrop */}
      <div className="zm-footer__visual">
        <img
          src={ingotStackImg}
          alt="Zion Metals stacked aluminium alloy ingots"
          className="zm-footer__visual-img"
        />
        <div className="zm-footer__visual-overlay" />
        <div className="zm-container zm-footer__bottom-bar">
          <span>© {new Date().getFullYear()} Zion Metals. All rights reserved.</span>
          <span>Alloy Smelting · Spectro Tested · Bulk Supply</span>
        </div>
      </div>
    </footer>
  );
}
