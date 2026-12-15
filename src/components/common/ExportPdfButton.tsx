import React from 'react';
import { Button, useTheme } from '@mui/material';
import type { ButtonProps } from '@mui/material';

interface ExportPdfButtonProps extends ButtonProps {
    onClick: () => void;
    disabled?: boolean;
}

const ExportPdfButton: React.FC<ExportPdfButtonProps> = ({ onClick, disabled, sx, children = "Export PDF", ...props }) => {
    useTheme();

    return (
        <Button
            variant="contained"
            onClick={onClick}
            disabled={disabled}
            sx={{
                backgroundColor: '#B91C1C',
                color: '#FFFFFF',
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
                boxShadow: 'none',
                px: 2.25,
                '&:hover': {
                    backgroundColor: '#991B1B',
                    boxShadow: 'none',
                },
                '&.Mui-disabled': {
                    backgroundColor: '#FCA5A5',
                    color: '#FFFFFF',
                },
                ...sx
            }}
            {...props}
        >
            {children}
        </Button>
    );
};

export default ExportPdfButton;
