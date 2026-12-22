import { useState, useEffect } from 'react';
import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TextField,
  Button,
  Box,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { getDaysInMonth, isSunday, format } from 'date-fns';
import type { Employee } from '../../employeeMaster/types/employee';
import { getAttendanceDayWeight, type AttendanceRecord } from '../../attendance/types/attendance';
import type { SalaryRecord } from '../types/salarySheet';
import { exportFifteenDaysSalaryToExcel } from '../utils/salarySheetExport';
import { exportFifteenDaysSalaryToPdf } from '../utils/salarySheetPdfExport';

export interface SalaryTableRef {
  exportExcel: () => void;
  exportPdf: () => void;
}

interface FifteenDaysSalaryTableProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  salaryRecords: SalaryRecord[];
  currentMonth: Date;
  monthYearStr: string;
  onSaveRecord: (record: Omit<SalaryRecord, 'id' | 'updatedAt'>) => Promise<void>;
  onSaveAllRecords: (records: Omit<SalaryRecord, 'id' | 'updatedAt'>[]) => Promise<void>;
}

type Period = 'first15' | 'next15' | 'full30';

const FifteenDaysSalaryTable = React.forwardRef<SalaryTableRef, FifteenDaysSalaryTableProps>(({
  employees,
  attendanceRecords,
  salaryRecords,
  currentMonth,
  monthYearStr,
  onSaveRecord,
  onSaveAllRecords,
}, ref) => {
  const [period, setPeriod] = useState<Period>('first15');
  const [editableRows, setEditableRows] = useState<Record<string, { previousHolding: number, holdingAmount: number }>>({});

  // Initialize editable state
  useEffect(() => {
    const stateMap: Record<string, { previousHolding: number, holdingAmount: number }> = {};

    employees.forEach(emp => {
      const record = salaryRecords.find(r => r.employeeId === emp.employeeId && r.period === period);
      stateMap[emp.employeeId] = {
        previousHolding: record?.previousHolding || 0,
        holdingAmount: record?.holdingAmount || 0,
      };
    });

    setEditableRows(stateMap);
  }, [employees, salaryRecords, period]);

  React.useImperativeHandle(ref, () => ({
    exportExcel: () => {
      exportFifteenDaysSalaryToExcel(employees, attendanceRecords, currentMonth, period, editableRows);
    },
    exportPdf: () => {
      exportFifteenDaysSalaryToPdf(employees, attendanceRecords, currentMonth, period, editableRows);
    }
  }), [employees, attendanceRecords, currentMonth, period, editableRows]);

  const handlePeriodChange = (
    _event: React.MouseEvent<HTMLElement>,
    newPeriod: Period | null,
  ) => {
    if (newPeriod !== null) {
      setPeriod(newPeriod);
    }
  };

  const handleInputChange = (employeeId: string, field: 'previousHolding' | 'holdingAmount', value: string) => {
    setEditableRows(prev => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        [field]: parseFloat(value) || 0
      }
    }));
  };

  const handleSave = (employeeId: string) => {
    const data = editableRows[employeeId] || { previousHolding: 0, holdingAmount: 0 };

    onSaveRecord({
      employeeId,
      monthYear: monthYearStr,
      period: period,
      asOnDateSalary: 0,
      hike: 0,
      pf: 0,
      esi: 0,
      salaryAdvance: 0,
      lop: 0,
      remark: '',
      previousHolding: data.previousHolding || 0,
      holdingAmount: data.holdingAmount || 0,
      updatedBy: ''
    });
  };

  const handleSaveAll = () => {
    const recordsToSave = employees.map(emp => {
      const data = editableRows[emp.employeeId] || { previousHolding: 0, holdingAmount: 0 };

      return {
        employeeId: emp.employeeId,
        monthYear: monthYearStr,
        period: period,
        asOnDateSalary: 0,
        hike: 0,
        pf: 0,
        esi: 0,
        salaryAdvance: 0,
        lop: 0,
        remark: '',
        previousHolding: data.previousHolding || 0,
        holdingAmount: data.holdingAmount || 0,
        updatedBy: ''
      };
    });
    onSaveAllRecords(recordsToSave);
  };

  const daysInMonth = getDaysInMonth(currentMonth);
  const startDay = period === 'next15' ? 16 : 1;
  const endDay = period === 'first15' ? 15 : daysInMonth;

  const dates: Date[] = [];
  for (let i = startDay; i <= endDay; i++) {
    dates.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i));
  }

  // Light minimal ERP header & cell styles
  const headerStyle = {
    backgroundColor: '#f8fafc',
    color: '#475569',
    fontWeight: 700,
    borderRight: '1px solid #e2e8f0',
    borderBottom: '1px solid #e2e8f0',
    fontSize: '0.7rem',
    p: '8px 6px',
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    textAlign: 'center' as const,
  };

  const cellStyle = {
    p: '6px 8px',
    borderRight: '1px solid #f1f5f9',
    borderBottom: '1px solid #f1f5f9',
    fontSize: '0.8rem',
    whiteSpace: 'nowrap',
    color: '#0f172a',
  };

  const inputStyle = {
    '& .MuiInputBase-input': { p: '4px 6px', fontSize: '0.8rem', width: '68px', textAlign: 'right' }
  };

  let totalNetAmount = 0;
  let totalPayableAmount = 0;
  let totalOverallPresent = 0;

  const dailyPresentCount = new Array(dates.length).fill(0);

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <ToggleButtonGroup
          value={period}
          exclusive
          onChange={handlePeriodChange}
          size="small"
          sx={{
            '& .MuiToggleButton-root': {
              textTransform: 'none',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: '#475569',
              borderColor: '#e2e8f0',
              px: 1.75,
              '&.Mui-selected': {
                bgcolor: '#f1f5f9',
                color: '#0f172a',
                fontWeight: 700,
              },
            },
          }}
        >
          <ToggleButton value="first15">First 15 Days (1-15)</ToggleButton>
          <ToggleButton value="next15">Next 15 Days (16-End)</ToggleButton>
          <ToggleButton value="full30">30 Days / Full Month (1-End)</ToggleButton>
        </ToggleButtonGroup>

        <Button
          variant="contained"
          onClick={handleSaveAll}
          sx={{
            textTransform: 'none',
            borderRadius: '10px',
            fontWeight: 700,
            fontSize: '0.8rem',
            bgcolor: '#0B0F17',
            '&:hover': { bgcolor: '#1E293B' },
          }}
        >
          Save All
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ maxHeight: '75vh', overflow: 'auto', border: '1px solid #e2e8f0', boxShadow: 'none' }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell
                colSpan={dates.length + 7}
                align="center"
                sx={{
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  py: 1,
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                LABOUR WAGES — {format(dates[0], 'dd-MM-yyyy')} to {format(dates[dates.length - 1], 'dd-MM-yyyy')} ({period === 'full30' ? '30-Day Full Month' : period === 'first15' ? 'First 15 Days' : 'Next 15 Days'})
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell sx={headerStyle}>S.NO.</TableCell>
              <TableCell sx={{ ...headerStyle, textAlign: 'left' }}>NAME</TableCell>
              {dates.map((d, i) => (
                <TableCell key={i} sx={headerStyle}>{format(d, 'dd.MM.yy')}</TableCell>
              ))}
              <TableCell sx={headerStyle}>WAGES<br/>PER DAY</TableCell>
              <TableCell sx={headerStyle}>WORKING<br/>DAYS</TableCell>
              <TableCell sx={{ ...headerStyle, backgroundColor: '#eff6ff', color: '#1e40af' }}>NET<br/>AMOUNT</TableCell>
              <TableCell sx={headerStyle}>HOLDING<br/>AMOUNT</TableCell>
              <TableCell sx={{ ...headerStyle, backgroundColor: '#d0efef', color: '#0f4c5c' }}>PAYABLE<br/>AMOUNT</TableCell>
              <TableCell sx={headerStyle}>ACTION</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {employees.map((emp, index) => {
              const rowState = editableRows[emp.employeeId] || { previousHolding: 0, holdingAmount: 0 };

              const wagesPer = parseFloat(String(emp.dailyWages || 0)) || 0;
              let presentCount = 0;

              const dateCells = dates.map((dateObj, dIndex) => {
                const dateStr = format(dateObj, 'yyyy-MM-dd');
                const attRecord = attendanceRecords.find(r => r.employeeId === emp.employeeId && r.date === dateStr);

                let cellValue = '';
                let bgColor = '#ffffff';
                let textColor = '#334155';
                const dayWeight = getAttendanceDayWeight(attRecord?.status);

                if (attRecord?.status === 'Present') {
                  cellValue = 'P';
                  bgColor = '#ecfdf5';
                  textColor = '#047857';
                } else if (attRecord?.status === 'HF') {
                  cellValue = 'HF';
                  bgColor = '#fef3c7';
                  textColor = '#b45309';
                } else if (attRecord?.status === 'N') {
                  cellValue = 'N';
                  bgColor = '#ede9fe';
                  textColor = '#5b21b6';
                } else if (attRecord?.status === 'P/N') {
                  cellValue = 'P/N';
                  bgColor = '#eff6ff';
                  textColor = '#1d4ed8';
                } else if (attRecord?.status === 'Absent') {
                  cellValue = 'AB';
                  bgColor = '#fef2f2';
                  textColor = '#b91c1c';
                } else if (isSunday(dateObj)) {
                  cellValue = 'Sun';
                  bgColor = '#fff7ed';
                  textColor = '#c2410c';
                }

                if (dayWeight > 0) {
                  presentCount += dayWeight;
                  dailyPresentCount[dIndex] += dayWeight;
                }

                return (
                  <TableCell
                    key={dIndex}
                    align="center"
                    sx={{
                      ...cellStyle,
                      backgroundColor: bgColor,
                      color: textColor,
                      fontWeight: cellValue ? 600 : 400,
                      fontSize: '0.75rem',
                    }}
                  >
                    {cellValue}
                  </TableCell>
                );
              });

              const netAmount = wagesPer * presentCount;
              const payableAmount = netAmount + (rowState.previousHolding || 0) - (rowState.holdingAmount || 0);

              totalNetAmount += netAmount;
              totalPayableAmount += payableAmount;
              totalOverallPresent += presentCount;

              return (
                <TableRow key={emp.employeeId} hover>
                  <TableCell align="center" sx={cellStyle}>{index + 1}</TableCell>
                  <TableCell sx={{ ...cellStyle, fontWeight: 600, backgroundColor: '#f8fafc' }}>{emp.fullName}</TableCell>

                  {dateCells}

                  <TableCell align="right" sx={cellStyle}>{wagesPer.toFixed(2)}</TableCell>
                  <TableCell align="center" sx={{ ...cellStyle, fontWeight: 600 }}>{presentCount}</TableCell>
                  <TableCell align="right" sx={{ ...cellStyle, backgroundColor: '#eff6ff', color: '#1e40af', fontWeight: 700 }}>
                    {netAmount.toFixed(2)}
                  </TableCell>

                  <TableCell sx={cellStyle}>
                    <TextField
                      size="small"
                      variant="outlined"
                      sx={inputStyle}
                      value={(rowState.holdingAmount === 0 || rowState.holdingAmount === undefined) ? '' : rowState.holdingAmount}
                      onChange={e => handleInputChange(emp.employeeId, 'holdingAmount', e.target.value)}
                    />
                  </TableCell>

                  <TableCell align="right" sx={{ ...cellStyle, backgroundColor: '#d0efef', color: '#0f4c5c', fontWeight: 700 }}>
                    {payableAmount.toFixed(2)}
                  </TableCell>

                  <TableCell align="center" sx={cellStyle}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => handleSave(emp.employeeId)}
                      sx={{
                        textTransform: 'none',
                        borderRadius: '6px',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        minWidth: 'auto',
                        px: 1.5,
                        py: 0.35,
                        borderColor: '#cbd5e1',
                        color: '#0f172a',
                      }}
                    >
                      Save
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}

            {/* Light Minimal Totals Footer Row */}
            <TableRow sx={{ backgroundColor: '#f1f5f9', borderTop: '2px solid #cbd5e1' }}>
              <TableCell colSpan={2} align="center" sx={{ ...cellStyle, fontWeight: 700, color: '#0f172a', backgroundColor: '#f1f5f9' }}>
                TOTAL / NO.OF.P
              </TableCell>
              {dailyPresentCount.map((count, i) => (
                <TableCell key={i} align="center" sx={{ ...cellStyle, fontWeight: 700, color: '#334155', backgroundColor: '#f1f5f9' }}>
                  {count > 0 ? count : ''}
                </TableCell>
              ))}
              <TableCell align="center" sx={{ ...cellStyle, backgroundColor: '#f1f5f9' }}></TableCell>
              <TableCell align="center" sx={{ ...cellStyle, fontWeight: 700, color: '#0f172a', backgroundColor: '#f1f5f9' }}>
                {totalOverallPresent}
              </TableCell>
              <TableCell align="right" sx={{ ...cellStyle, fontWeight: 700, color: '#1e40af', backgroundColor: '#dbeafe' }}>
                {totalNetAmount.toFixed(2)}
              </TableCell>
              <TableCell align="right" sx={{ ...cellStyle, fontWeight: 700, color: '#475569', backgroundColor: '#f1f5f9' }}>
                TOTAL PAYABLE
              </TableCell>
              <TableCell align="right" sx={{ ...cellStyle, fontWeight: 700, color: '#0f4c5c', backgroundColor: '#aee3e0' }}>
                {totalPayableAmount.toFixed(2)}
              </TableCell>
              <TableCell sx={{ ...cellStyle, backgroundColor: '#f1f5f9' }}></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
});

export default FifteenDaysSalaryTable;
