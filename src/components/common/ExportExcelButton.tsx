import React from 'react';
import { Button, useTheme } from '@mui/material';
import type { ButtonProps } from '@mui/material';

interface ExportExcelButtonProps extends ButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

const ExportExcelButton: React.FC<ExportExcelButtonProps> = ({ onClick, disabled, sx, children = "Export Excel", ...props }) => {
  useTheme();

  return (
    <Button
      variant="contained"
      onClick={onClick}
      disabled={disabled}
      sx={{
        backgroundColor: '#065F46',
        color: '#FFFFFF',
        borderRadius: '10px',
        textTransform: 'none',
        fontWeight: 600,
        boxShadow: 'none',
        px: 2.25,
        '&:hover': {
          backgroundColor: '#064E3B',
          boxShadow: 'none',
        },
        '&.Mui-disabled': {
          backgroundColor: '#6EE7B7',
          color: '#FFFFFF',
        },
        ...sx,
      }}
      {...props}
    >
      {children}
    </Button>
  );
};

export default ExportExcelButton;
