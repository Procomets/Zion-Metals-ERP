import { createTheme } from '@mui/material/styles';

const ERP_FONT_FAMILY = '"Manrope", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0B0F17',
      light: '#1E293B',
      dark: '#000000',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#475569',
      light: '#64748B',
      dark: '#1E293B',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0F172A',
      secondary: '#64748B',
    },
    divider: '#E5E7EB',
    success: {
      main: '#16A34A',
    },
    warning: {
      main: '#D97706',
    },
    error: {
      main: '#DC2626',
    },
  },
  typography: {
    fontFamily: ERP_FONT_FAMILY,
    h1: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 700,
      fontSize: '1.625rem',
      lineHeight: 1.25,
      color: '#0F172A',
    },
    h2: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 700,
      fontSize: '1.5rem',
      lineHeight: 1.25,
      color: '#0F172A',
    },
    h3: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 600,
      fontSize: '1.35rem',
      lineHeight: 1.3,
      color: '#0F172A',
    },
    h4: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 700,
      fontSize: '1.375rem',
      lineHeight: 1.3,
      color: '#0F172A',
    },
    h5: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 600,
      fontSize: '1.0625rem',
      lineHeight: 1.35,
      color: '#0F172A',
    },
    h6: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 600,
      fontSize: '0.95rem',
      lineHeight: 1.4,
      color: '#0F172A',
    },
    subtitle1: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 500,
      fontSize: '0.875rem',
    },
    subtitle2: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 600,
      fontSize: '0.8125rem',
    },
    body1: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 400,
      fontSize: '0.875rem',
    },
    body2: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 400,
      fontSize: '0.8125rem',
    },
    button: {
      fontFamily: ERP_FONT_FAMILY,
      fontWeight: 600,
      fontSize: '0.84rem',
      textTransform: 'none',
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F8FAFC',
          color: '#0F172A',
          scrollbarColor: '#cbd5e1 #f8fafc',
          '&::-webkit-scrollbar, & *::-webkit-scrollbar': {
            width: 7,
            height: 7,
          },
          '&::-webkit-scrollbar-track, & *::-webkit-scrollbar-track': {
            background: '#f8fafc',
            borderRadius: 4,
          },
          '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
            background: '#e2e8f0',
            borderRadius: 4,
            '&:hover': {
              background: '#cbd5e1',
            },
          },
        },
      },
    },
    MuiTypography: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.84rem',
          borderRadius: 10,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
        containedPrimary: {
          backgroundColor: '#0B0F17',
          color: '#FFFFFF',
          '&:hover': {
            backgroundColor: '#1E293B',
          },
        },
        outlinedPrimary: {
          borderColor: '#E2E8F0',
          color: '#0F172A',
          backgroundColor: '#FFFFFF',
          '&:hover': {
            borderColor: '#CBD5E1',
            backgroundColor: '#F8FAFC',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        outlined: {
          borderColor: '#E5E7EB',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          border: '1px solid #E5E7EB',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          borderRadius: 16,
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid #E5E7EB',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: '#F8FAFC',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:hover': {
            backgroundColor: '#F8FAFC',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 700,
          fontSize: '0.7rem',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          color: '#475569',
          backgroundColor: '#F8FAFC',
          borderBottom: '1px solid #E5E7EB',
          paddingTop: 11,
          paddingBottom: 11,
        },
        body: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 400,
          fontSize: '0.8rem',
          color: '#1E293B',
          borderBottom: '1px solid #F1F5F9',
          paddingTop: 11,
          paddingBottom: 11,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          borderRadius: 10,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#E2E8F0',
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#CBD5E1',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#0F172A',
            borderWidth: 1.5,
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 500,
          fontSize: '0.8125rem',
          color: '#64748B',
          '&.Mui-focused': {
            color: '#0F172A',
          },
        },
      },
    },
    MuiFormLabel: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 500,
          fontSize: '0.8125rem',
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 400,
          fontSize: '0.875rem',
        },
        input: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 400,
          fontSize: '0.875rem',
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        select: {
          fontFamily: ERP_FONT_FAMILY,
          fontWeight: 400,
          fontSize: '0.875rem',
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          fontSize: '0.875rem',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        label: {
          fontFamily: ERP_FONT_FAMILY,
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontFamily: ERP_FONT_FAMILY,
          color: '#0F172A !important',
          fontWeight: 700,
          fontSize: '1.1rem',
        },
      },
    },
  },
});

export default theme;
