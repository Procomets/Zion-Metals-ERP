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
