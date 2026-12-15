import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import theme from './app/theme';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { MaterialProvider } from './context/MaterialContext';

const queryClient = new QueryClient();

// Prevent mouse-wheel scrolling from accidentally changing focused number input values
document.addEventListener(
  'wheel',
  (e) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement &&
      target.type === 'number' &&
      document.activeElement === target
    ) {
      target.blur();
    }
  },
  { passive: true }
);

// Prevent ArrowUp / ArrowDown from changing number input values globally
document.addEventListener(
  'keydown',
  (e) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement &&
      target.type === 'number' &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown')
    ) {
      e.preventDefault();
    }
  },
  { capture: true }
);

// Move focus to the next editable field when pressing Enter
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) {
    return;
  }

  const target = e.target;
  const isInput =
    target instanceof HTMLInputElement &&
    !['submit', 'button', 'reset', 'checkbox', 'radio', 'file'].includes(target.type);
  const isSelect = target instanceof HTMLSelectElement;

  if (!isInput && !isSelect) return;
  if (target.closest('[role="listbox"]')) return;

  const container =
    target.closest('form') ||
    target.closest('[role="dialog"]') ||
    document.body;

  const selector = [
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([disabled]):not([readonly])',
    'select:not([disabled])',
    'textarea:not([disabled]):not([readonly])',
  ].join(', ');

  const focusables = Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.tabIndex !== -1 && (el.offsetParent !== null || el === document.activeElement)
  );

  const currentIdx = focusables.indexOf(target);
  if (currentIdx >= 0 && currentIdx < focusables.length - 1) {
    e.preventDefault();
    const nextEl = focusables[currentIdx + 1];
    nextEl.focus();
    if (nextEl instanceof HTMLInputElement && typeof nextEl.select === 'function') {
      nextEl.select();
    }
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AuthProvider>
          <MaterialProvider>
            <App />
          </MaterialProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
