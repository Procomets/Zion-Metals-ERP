import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import heroFactoryImg from '../features/landing/assets/hero-factory.png';
import zionLogo from '../assets/zion-metals-logo.png';
import '../pages/AuthPages.css';

interface AuthSplitLayoutProps {
  title: ReactNode;
  children: ReactNode;
}

export const AuthSplitLayout = ({ title, children }: AuthSplitLayoutProps) => {
  return (
    <div className="zm-auth-page">
      {/* Left grayscale industrial foundry panel */}
      <aside className="zm-auth-left">
        <img
          src={heroFactoryImg}
          alt="Zion Metals manufacturing plant"
          className="zm-auth-left__bg"
        />
        <div className="zm-auth-left__overlay" />

        <Link to="/" className="zm-auth-back">
          <ArrowLeft size={16} />
          <span>Zion Metals</span>
        </Link>

        <div className="zm-auth-left__footer">
          <span className="zm-auth-left__erp">ENTERPRISE RESOURCE PLANNING</span>
          <span className="zm-auth-left__copy">© Procomets Solutions 2026</span>
        </div>
      </aside>

      {/* Right crisp white form panel */}
      <main className="zm-auth-right">
        <Link to="/" className="zm-auth-mobile-back">
          <ArrowLeft size={16} />
          <span>Zion Metals</span>
        </Link>

        <div className="zm-auth-card">
          <img src={zionLogo} alt="Zion Metals" className="zm-auth-logo" />
          <h1 className="zm-auth-title">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
};
