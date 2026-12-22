import './styles/global.css';
import './pages/Home.css';
import { Outlet, useLocation } from 'react-router-dom';
import Footer from './components/Footer/Footer';

export default function LandingLayout() {
  const { pathname } = useLocation();

  return (
    <div className="landing-page">
      <div key={pathname} className="zm-page-clip-reveal">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
}
