import React, { useState, useEffect, forwardRef, useImperativeHandle, useMemo } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TextField,
  Button,
  Typography,
} from '@mui/material';
import { format, getDaysInMonth } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import type { Employee } from '../../employeeMaster/types/employee';
import type { ProductionLedgerEntry } from '../../productionLedger/types/productionLedger.types';
import type { SalaryRecord } from '../types/salarySheet';
import type { SalaryTableHandle } from '../pages/SalarySheetPage';

interface SupervisorSalaryTableProps {
  employees: Employee[];
  productionEntries: ProductionLedgerEntry[];
  salaryRecords: SalaryRecord[];
  currentMonth: Date;
  monthYearStr: string;
  onSaveRecord: (record: Partial<SalaryRecord>) => Promise<void>;
  onSaveAllRecords?: (records: Partial<SalaryRecord>[]) => Promise<void>;
}

const getEntryDateStr = (d: Timestamp | string | undefined): string => {
  if (!d) return '';
  if (d instanceof Timestamp) return d.toDate().toISOString().slice(0, 10);
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
};

export const SupervisorSalaryTable = forwardRef<SalaryTableHandle, SupervisorSalaryTableProps>(
  ({ employees, productionEntries, salaryRecords, currentMonth, monthYearStr, onSaveRecord, onSaveAllRecords }, ref) => {
    const [editableRows, setEditableRows] = useState<Record<string, { advance: number; holdingAmount: number }>>({});

    useEffect(() => {
      const initial: Record<string, { advance: number; holdingAmount: number }> = {};
      employees.forEach((emp) => {
        const record = salaryRecords.find(
          (r) => r.employeeId === emp.employeeId && r.period === 'supervisor'
        );
        initial[emp.employeeId] = {
          advance: record?.advance ?? 0,
          holdingAmount: record?.holdingAmount ?? 0,
        };
      });
      setEditableRows(initial);
    }, [employees, salaryRecords]);

    const daysInMonth = getDaysInMonth(currentMonth);
    const dates = useMemo(
      () =>
        Array.from({ length: daysInMonth }, (_, i) => {
          const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i + 1);
          return {
            day: i + 1,
            iso: format(d, 'yyyy-MM-dd'),
            label: String(i + 1).padStart(2, '0'),
          };
        }),
      [currentMonth, daysInMonth]
    );

    // Map: supervisorName (lowercase) -> dateIso -> totalInputKg
    const weightBySupervisorAndDate = useMemo(() => {
      const map: Record<string, Record<string, number>> = {};
      productionEntries.forEach((entry) => {
        const sup = (entry.supervisorName || '').trim().toLowerCase();
        if (!sup) return;
        const dateIso = getEntryDateStr(entry.date);
        if (!dateIso.startsWith(monthYearStr)) return;
        const inputKg = Number(entry.totalInputKg) || 0;
        if (!map[sup]) map[sup] = {};
        map[sup][dateIso] = (map[sup][dateIso] || 0) + inputKg;
      });
      return map;
    }, [productionEntries, monthYearStr]);

    const buildRecordPayload = (emp: Employee, vals: { advance: number; holdingAmount: number }): Partial<SalaryRecord> => {
      const supKey = emp.fullName.trim().toLowerCase();
      const dailyMap = weightBySupervisorAndDate[supKey] || {};
      const totalWeight = dates.reduce((sum, d) => sum + (dailyMap[d.iso] || 0), 0);
      const perKg = Number(emp.perKgAmount) || 0;
      const totalSalary = Math.round(totalWeight * perKg);
      const netSalary = totalSalary - (vals.advance || 0);
      const payableAmount = netSalary - (vals.holdingAmount || 0);

      return {
        employeeId: emp.employeeId,
        employeeCode: emp.employeeCode,
        employeeName: emp.fullName,
        employeeType: emp.employeeType,
        monthYear: monthYearStr,
        period: 'supervisor' as any,
        baseSalary: perKg,
        presentDays: totalWeight,
        otHours: 0,
        otAmount: 0,
        advance: vals.advance || 0,
        holdingAmount: vals.holdingAmount || 0,
        netSalary,
        payableAmount,
      };
    };

    const handleFieldChange = (empId: string, field: 'advance' | 'holdingAmount', value: string) => {
      const num = value === '' ? 0 : Math.max(0, Number(value) || 0);
      setEditableRows((prev) => ({
        ...prev,
        [empId]: {
          ...(prev[empId] || { advance: 0, holdingAmount: 0 }),
          [field]: num,
        },
      }));
    };

    // Auto-save on blur so changes are persisted before switching tabs/modules
    const handleFieldBlur = async (emp: Employee) => {
      const vals = editableRows[emp.employeeId] || { advance: 0, holdingAmount: 0 };
      await onSaveRecord(buildRecordPayload(emp, vals));
    };

    const handleSaveAll = async () => {
      const payloads = employees.map((emp) =>
        buildRecordPayload(emp, editableRows[emp.employeeId] || { advance: 0, holdingAmount: 0 })
      );
      if (onSaveAllRecords) {
        await onSaveAllRecords(payloads);
      } else {
        for (const p of payloads) {
          await onSaveRecord(p);
        }
      }
    };

    useImperativeHandle(ref, () => ({
      exportExcel: () => {},
      exportPdf: () => {},
    }));

    return (
      <Box>
        <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
            SUPERVISOR SALARY — {format(currentMonth, 'MMMM yyyy')} (Total Production Input Weight × Per Kg Rate)
          </Typography>

          <Button
            variant="contained"
            onClick={handleSaveAll}
            sx={{
              textTransform: 'none',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.82rem',
              bgcolor: '#0B0F17',
              '&:hover': { bgcolor: '#1e293b' },
            }}
          >
            Save All
          </Button>
        </Box>

        <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 540, overflowX: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 50 }}>S.No</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 90 }}>Emp ID</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 150 }}>Supervisor</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 90 }} align="right">Rate (₹/kg)</TableCell>
                {dates.map((d) => (
                  <TableCell key={d.iso} sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 54 }} align="center">
                    {d.label}
                  </TableCell>
                ))}
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 110 }} align="right">Total Wt (kg)</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 110 }} align="right">Total Salary</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 110 }} align="center">Advance</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 110 }} align="right">Net Amount</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc', minWidth: 120 }} align="center">Holding Amount</TableCell>
                <TableCell sx={{ fontWeight: 700, bgcolor: '#ecfdf5', minWidth: 120 }} align="right">Payable Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={dates.length + 10} align="center" sx={{ py: 4, color: '#64748b' }}>
                    No Supervisor employees found in Employee Master.
                  </TableCell>
                </TableRow>
              ) : (
                employees.map((emp, idx) => {
                  const supKey = emp.fullName.trim().toLowerCase();
                  const dailyMap = weightBySupervisorAndDate[supKey] || {};
                  const totalWeight = dates.reduce((sum, d) => sum + (dailyMap[d.iso] || 0), 0);
                  const perKg = Number(emp.perKgAmount) || 0;
                  const totalSalary = Math.round(totalWeight * perKg);
                  const vals = editableRows[emp.employeeId] || { advance: 0, holdingAmount: 0 };
                  const netAmount = totalSalary - vals.advance;
                  const payableAmount = netAmount - vals.holdingAmount;

                  return (
                    <TableRow key={emp.employeeId} hover>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{emp.employeeCode || emp.employeeId}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{emp.fullName}</TableCell>
                      <TableCell align="right">₹{perKg.toFixed(2)}</TableCell>
                      {dates.map((d) => {
                        const wt = dailyMap[d.iso] || 0;
                        return (
                          <TableCell key={d.iso} align="center" sx={{ fontSize: '0.76rem', color: wt > 0 ? '#0f172a' : '#cbd5e1', fontWeight: wt > 0 ? 600 : 400 }}>
                            {wt > 0 ? wt.toFixed(0) : '—'}
                          </TableCell>
                        );
                      })}
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{totalWeight.toFixed(2)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>₹{totalSalary.toLocaleString('en-IN')}</TableCell>
                      <TableCell align="center">
                        <TextField
                          size="small"
                          type="number"
                          value={vals.advance || ''}
                          onChange={(e) => handleFieldChange(emp.employeeId, 'advance', e.target.value)}
                          onBlur={() => handleFieldBlur(emp)}
                          sx={{ width: 92 }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, color: '#1d4ed8' }}>
                        {netAmount.toFixed(2)}
                      </TableCell>
                      <TableCell align="center">
                        <TextField
                          size="small"
                          type="number"
                          value={vals.holdingAmount || ''}
                          onChange={(e) => handleFieldChange(emp.employeeId, 'holdingAmount', e.target.value)}
                          onBlur={() => handleFieldBlur(emp)}
                          sx={{ width: 96 }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, bgcolor: '#ecfdf5', color: '#047857' }}>
                        {payableAmount.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  }
);
