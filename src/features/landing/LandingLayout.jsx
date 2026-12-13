import './styles/global.css';
import { Outlet } from 'react-router-dom';
import Footer from './components/Footer/Footer';

export default function LandingLayout() {
  return (
    <div className="landing-page">
      <Outlet />
      <Footer />
    </div>
  );
}
