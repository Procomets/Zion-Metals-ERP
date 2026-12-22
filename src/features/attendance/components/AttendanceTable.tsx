import React, { useMemo, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Box,
  Typography,
  Tooltip,
  Menu,
  MenuItem,
} from '@mui/material';
import type { Employee } from '../../employeeMaster/types/employee';
import {
  ATTENDANCE_OPTIONS,
  getAttendanceDayWeight,
  type AttendanceRecord,
  type AttendanceStatus,
} from '../types/attendance';
import { useAuth } from '../../../context/AuthContext';
import { format, getDaysInMonth, isSunday, isToday } from 'date-fns';

interface AttendanceTableProps {
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  currentMonth: Date; // A date object representing the selected month (usually 1st of month)
  isSettingsBlocked: boolean;
  onToggleAttendance: (
    employeeId: string,
    dateStr: string,
    currentStatus: AttendanceStatus | null,
    explicitStatus?: AttendanceStatus | null
  ) => Promise<void>;
  searchQuery: string;
}

const AttendanceTable: React.FC<AttendanceTableProps> = ({
  employees,
  attendanceRecords,
  currentMonth,
  isSettingsBlocked,
  onToggleAttendance,
  searchQuery,
}) => {
  const { profile } = useAuth();
  const role = profile?.role?.toLowerCase() || '';
  const isAdmin = role.includes('admin');
  const isAccountsManager = role.includes('accounts manager') || role.includes('account manager');

  // Number of days in the selected month
  const daysInMonth = getDaysInMonth(currentMonth);

  // Array of day numbers [1, 2, ..., 31]
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Pre-compute Sundays for working days calculation
  const sundaysCount = useMemo(() => {
    let count = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      if (isSunday(d)) count++;
    }
    return count;
  }, [currentMonth, daysInMonth]);

  const totalWorkingDays = daysInMonth - sundaysCount;

  // Filter employees
  const filteredEmployees = employees.filter(emp =>
    emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.employeeId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [menuTarget, setMenuTarget] = useState<{
    anchorEl: HTMLElement;
    empId: string;
    dateStr: string;
    currentStatus: AttendanceStatus | null;
  } | null>(null);

  const handleCellClick = (event: React.MouseEvent<HTMLElement>, empId: string, day: number) => {
    const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    const dateStr = format(d, 'yyyy-MM-dd');
    const isTodayDate = isToday(d);

    if (!isAdmin) {
      if (isSettingsBlocked) {
        alert('Attendance is currently blocked by Admin.');
        return;
      }
      if (isAccountsManager && !isTodayDate) {
        alert('Accounts Manager can only mark attendance for today.');
        return;
      }
      if (!isAccountsManager && !isTodayDate) {
        alert('You can only mark attendance for today.');
        return;
      }
    }

    const record = attendanceRecords.find(r => r.employeeId === empId && r.date === dateStr);
    const currentStatus = record ? record.status : null;
    setMenuTarget({
      anchorEl: event.currentTarget,
      empId,
      dateStr,
      currentStatus,
    });
  };

  const handleSelectStatus = async (status: AttendanceStatus | null) => {
    if (!menuTarget) return;
    const { empId, dateStr, currentStatus } = menuTarget;
    setMenuTarget(null);
    await onToggleAttendance(empId, dateStr, currentStatus, status);
  };

  return (
    <Box>
      <TableContainer
        component={Paper}
        sx={{
          maxHeight: '70vh',
          overflow: 'auto',
        }}
      >
      <Table stickyHeader size="small" sx={{ minWidth: 1200 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ minWidth: 50, fontWeight: 'bold' }}>S.No</TableCell>
            <TableCell sx={{ minWidth: 200, fontWeight: 'bold' }}>Employee Name</TableCell>
            {daysArray.map(day => {
              const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
              const isSun = isSunday(d);
              const isTod = isToday(d);
              return (
                <TableCell
                  key={day}
                  align="center"
                  sx={{
                    minWidth: 40,
                    fontWeight: 'bold',
                    p: 0.5,
                    backgroundColor: isTod ? '#e0f7fa' : isSun ? '#ffebee' : 'inherit',
                    borderRight: '1px solid #e0e0e0',
                  }}
                >
                  {day}
                </TableCell>
              );
            })}
            <TableCell align="center" sx={{ minWidth: 100, fontWeight: 'bold' }}>
              Working / Present
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {filteredEmployees.map((emp, index) => {
            let presentCount = 0;

            return (
              <TableRow key={emp.id} hover>
                <TableCell>{index + 1}</TableCell>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: "500" }}>{emp.fullName}</Typography>
                  <Typography variant="caption" color="textSecondary">{emp.employeeCode}</Typography>
                </TableCell>

                {daysArray.map(day => {
                  const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
                  const dateStr = format(d, 'yyyy-MM-dd');
                  const record = attendanceRecords.find(r => r.employeeId === emp.employeeId && r.date === dateStr);
                  
                  presentCount += getAttendanceDayWeight(record?.status);

                  const isSun = isSunday(d);
                  const isTod = isToday(d);

                  let bgColor = 'inherit';
                  let textColor = 'inherit';
                  let text = '-';

                  const matchedOpt = ATTENDANCE_OPTIONS.find((o) => o.status === record?.status);
                  if (matchedOpt) {
                    bgColor = matchedOpt.bgColor;
                    textColor = matchedOpt.textColor;
                    text = matchedOpt.code;
                  } else if (isTod) {
                    bgColor = '#e0f7fa'; // cyan light for today if unmarked
                  } else if (isSun) {
                    bgColor = '#fff3e0'; // orange light for sunday if unmarked
                  }

                  const isClickable = isAdmin || (isTod && !isSettingsBlocked);

                  return (
                    <TableCell
                      key={day}
                      align="center"
                      onClick={(e) => handleCellClick(e, emp.employeeId, day)}
                      sx={{
                        p: 0,
                        backgroundColor: bgColor,
                        borderRight: '1px solid #e0e0e0',
                        cursor: isClickable ? 'pointer' : 'default',
                        transition: 'background-color 0.2s',
                        '&:hover': {
                          backgroundColor: isClickable ? '#cbd5e1' : bgColor,
                        },
                      }}
                    >
                      <Tooltip title={isClickable ? 'Click to select attendance' : 'View only'}>
                        <Box sx={{ width: '100%', height: '100%', minHeight: 35, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Typography variant="body2" sx={{ color: textColor, fontWeight: record ? 'bold' : 'normal' }}>
                            {text}
                          </Typography>
                        </Box>
                      </Tooltip>
                    </TableCell>
                  );
                })}
                <TableCell align="center">
                  <Typography variant="body2" sx={{ fontWeight: "bold" }}>
                    {totalWorkingDays} / <Box component="span" sx={{ color: '#2e7d32' }}>{presentCount}</Box>
                  </Typography>
                </TableCell>
              </TableRow>
            );
          })}
          {filteredEmployees.length === 0 && (
            <TableRow>
              <TableCell colSpan={daysInMonth + 3} align="center">
                No employees found matching the criteria.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>

      <Menu
        anchorEl={menuTarget?.anchorEl}
        open={Boolean(menuTarget)}
        onClose={() => setMenuTarget(null)}
        slotProps={{ paper: { sx: { borderRadius: 2, minWidth: 210, p: 0.5 } } }}
      >
        {ATTENDANCE_OPTIONS.map((opt) => (
          <MenuItem
            key={opt.status}
            selected={menuTarget?.currentStatus === opt.status}
            onClick={() => handleSelectStatus(opt.status)}
            sx={{ borderRadius: 1.5, py: 0.75, gap: 1.25 }}
          >
            <Box
              sx={{
                minWidth: 34,
                textAlign: 'center',
                px: 0.75,
                py: 0.25,
                borderRadius: 1,
                bgcolor: opt.bgColor,
                color: opt.textColor,
                fontWeight: 700,
                fontSize: '0.75rem',
              }}
            >
              {opt.code}
            </Box>
            <Box sx={{ flex: 1, fontSize: '0.8rem', fontWeight: 600, color: '#0F172A' }}>
              {opt.label}
            </Box>
            <Box sx={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>
              {opt.weight}d
            </Box>
          </MenuItem>
        ))}
        <MenuItem
          onClick={() => handleSelectStatus(null)}
          sx={{ borderRadius: 1.5, py: 0.75, color: '#64748B', fontSize: '0.8rem', borderTop: '1px solid #f1f5f9', mt: 0.5 }}
        >
          Clear (Unmark)
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default AttendanceTable;
