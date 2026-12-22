import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CircularProgress } from '@mui/material';
import { Eye, EyeOff, AlertCircle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { isFirebaseConfigured, missingFirebaseEnvKeys } from '../firebase/firebaseConfig';

const getFriendlyAuthError = (err: any): string => {
  const code = err?.code || '';
  const msg = String(err?.message || '');

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/invalid-email' || msg.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/user-disabled' || msg.includes('auth/user-disabled')) {
    return 'This account has been disabled. Please contact an administrator.';
  }
  if (code === 'auth/too-many-requests' || msg.includes('auth/too-many-requests')) {
    return 'Too many failed login attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed')) {
    return 'Network connection error. Please check your internet and try again.';
  }
  if (msg && !msg.startsWith('Firebase:')) {
    return msg;
  }
  return 'Unable to sign in. Please verify your email and password.';
};

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(
    location.state?.message || null
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      console.error(err);
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title={
        <>
          Welcome, login to
          <br />
          your account.
        </>
      }
    >
      {!isFirebaseConfigured && (
        <div className="zm-auth-alert zm-auth-alert--error">
          Firebase is not configured. Copy <code>.env.example</code> to <code>.env.local</code> in{' '}
          <code>Zion-Metals-ERP</code> and set: {missingFirebaseEnvKeys.join(', ')}.
        </div>
      )}
      {error && <div className="zm-auth-alert zm-auth-alert--error">{error}</div>}
      {error && (
        <div className="zm-auth-alert zm-auth-alert--error" role="alert">
          <AlertCircle size={17} className="zm-auth-alert__icon" />
          <span className="zm-auth-alert__text">{error}</span>
          <button
            type="button"
            className="zm-auth-alert__close"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {infoMessage && <div className="zm-auth-alert zm-auth-alert--info">{infoMessage}</div>}

      <form className="zm-auth-form" onSubmit={handleSubmit}>
        <label className="zm-auth-field">
          <span className="zm-auth-field__label">Email Address:</span>
          <input
            id="login-email"
            type="email"
            className="zm-auth-input"
            placeholder="name@domain.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="zm-auth-field">
          <span className="zm-auth-field__label">Password:</span>
          <div className="zm-auth-input-wrap">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="zm-auth-input zm-auth-input--with-icon"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="zm-auth-eye-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>

        <button
          id="login-submit"
          type="submit"
          className="zm-auth-submit"
          disabled={loading}
        >
          {loading ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Sign In Here'}
        </button>
      </form>
    </AuthSplitLayout>
  );
};
