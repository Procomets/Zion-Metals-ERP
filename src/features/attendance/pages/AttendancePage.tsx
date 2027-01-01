import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Tabs,
  Tab,
  TextField,
  Grid,
  MenuItem,
} from '@mui/material';
import { useAuth } from '../../../context/AuthContext';
import { format } from 'date-fns';
import { getEmployees } from '../../employeeMaster/services/employeeService';
import type { Employee } from '../../employeeMaster/types/employee';
import {
  getAttendanceForMonth,
  markAttendance,
} from '../services/attendanceService';
import type { AttendanceRecord, AttendanceStatus } from '../types/attendance';
import AttendanceTable from '../components/AttendanceTable';
import EmployeeMonitor from '../components/EmployeeMonitor';
import ExportExcelButton from '../../../components/common/ExportExcelButton';
import ExportPdfButton from '../../../components/common/ExportPdfButton';
import { exportAttendanceToExcel } from '../utils/attendanceExport';
import { exportAttendanceToPdf } from '../utils/attendancePdfExport';

const AttendancePage: React.FC = () => {
  const { user, profile, canEditModule } = useAuth();
  const role = profile?.role?.toLowerCase() || '';
  const isAccount = role.includes('account');
  const canEdit = canEditModule('attendance');

  const [tabValue, setTabValue] = useState(0); // 0 = Monthly, 1 = Labour
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());
  
  const [searchQuery, setSearchQuery] = useState('');
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const monthYearStr = format(currentMonthDate, 'yyyy-MM');

  useEffect(() => {
    fetchData();
  }, [monthYearStr]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [emps, records] = await Promise.all([
        getEmployees(),
        getAttendanceForMonth(monthYearStr),
      ]);
      setEmployees(emps.filter(e => e.employmentStatus === 'Active')); // Only active employees
      setAttendanceRecords(records);
    } catch (error) {
      console.error('Failed to load attendance data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };



  const handleToggleAttendance = async (
    employeeId: string,
    dateStr: string,
    currentStatus: AttendanceStatus | null,
    explicitStatus?: AttendanceStatus | null
  ) => {
    let nextStatus: AttendanceStatus | null = null;
    if (explicitStatus !== undefined) {
      nextStatus = explicitStatus;
    } else {
      if (currentStatus === null) nextStatus = 'Present';
      else if (currentStatus === 'Present') nextStatus = 'HF';
      else if (currentStatus === 'HF') nextStatus = 'N';
      else if (currentStatus === 'N') nextStatus = 'P/N';
      else if (currentStatus === 'P/N') nextStatus = 'Absent';
      else nextStatus = null;
    }

    // Optimistic UI update
    setAttendanceRecords(prev => {
      if (nextStatus === null) {
        return prev.filter(r => !(r.employeeId === employeeId && r.date === dateStr));
      }
      
      const existingIdx = prev.findIndex(r => r.employeeId === employeeId && r.date === dateStr);
      if (existingIdx >= 0) {
        const newArr = [...prev];
        newArr[existingIdx] = { ...newArr[existingIdx], status: nextStatus };
        return newArr;
      }
      
      return [
        ...prev,
        {
          employeeId,
          date: dateStr,
          monthYear: monthYearStr,
          status: nextStatus,
          markedBy: user?.email || 'unknown',
          updatedAt: new Date(), // Mock timestamp for UI
        }
      ];
    });

    try {
      await markAttendance(employeeId, dateStr, monthYearStr, nextStatus, user?.email || 'unknown');
    } catch (error) {
      console.error('Failed to save attendance', error);
      alert('Failed to save attendance.');
      await fetchData(); // Revert on failure
    }
  };

  // Handle individual month/year changes inline in the JSX


  const monthlyEmployees = employees.filter(e => e.employeeType === 'Monthly Salary');
  const labourEmployees = employees.filter(
    (e) => e.employeeType === 'Labour' || e.employeeType === 'Supervisor'
  );

  const getFilteredEmployees = () => {
    const list = tabValue === 0 ? monthlyEmployees : labourEmployees;
    return list.filter(emp =>
      emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.employeeId.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const handleExport = async () => {
    try {
      const filtered = getFilteredEmployees();
      await exportAttendanceToExcel({
        employees: filtered,
        attendanceRecords,
        currentMonth: currentMonthDate,
        tabName: tabValue === 0 ? 'Monthly Salary Employees' : 'Labour Workers',
      });
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export to Excel.');
    }
  };

  const handleExportPdf = async () => {
    try {
      const filtered = getFilteredEmployees();
      await exportAttendanceToPdf({
        employees: filtered,
        attendanceRecords,
        currentMonth: currentMonthDate,
        tabName: tabValue === 0 ? 'Monthly Salary Employees' : 'Labour Workers',
      });
    } catch (error) {
      console.error('PDF Export failed:', error);
      alert('Failed to export to PDF.');
    }
  };

  return (
    <Box className="max-w-full">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 2 }}>
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
          Attendance Management
        </h1>
      </Box>

      {tabValue !== 2 && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 2 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Month"
                value={currentMonthDate.getMonth()}
                onChange={(e) => {
                  setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), parseInt(e.target.value), 1));
                }}
              >
                {Array.from({ length: 12 }, (_, i) => {
                  const d = new Date(2000, i, 1);
                  return (
                    <MenuItem key={i} value={i}>
                      {format(d, 'MMMM')}
                    </MenuItem>
                  );
                })}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Year"
                value={currentMonthDate.getFullYear()}
                onChange={(e) => {
                  setCurrentMonthDate(new Date(parseInt(e.target.value), currentMonthDate.getMonth(), 1));
                }}
              >
                {Array.from({ length: 10 }, (_, i) => {
                  const year = new Date().getFullYear() - 5 + i;
                  return (
                    <MenuItem key={year} value={year}>
                      {year}
                    </MenuItem>
                  );
                })}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Search Employee"
                placeholder="Name or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </Grid>
            {!isAccount && (
              <Grid size={{ xs: 12, sm: 2 }}>
                <ExportExcelButton
                  fullWidth
                  onClick={handleExport}
                  sx={{ height: 40 }}
                >
                  Excel
                </ExportExcelButton>
              </Grid>
            )}
            <Grid size={{ xs: 12, sm: 2 }}>
              <ExportPdfButton
                fullWidth
                onClick={handleExportPdf}
                sx={{ height: 40 }}
              >
                PDF
              </ExportPdfButton>
            </Grid>
          </Grid>
        </Paper>
      )}

      <Paper sx={{ width: '100%' }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tabValue} onChange={handleTabChange} indicatorColor="primary" textColor="primary">
            <Tab label="Monthly Salary Employees" />
            <Tab label="Labour Workers" />
            <Tab label="Employee Monitor" />
          </Tabs>
        </Box>
        
        <Box sx={{ p: 0 }}>
          {tabValue === 2 ? (
            <EmployeeMonitor employees={employees} />
          ) : loading ? (
            <Box sx={{ p: 4, textAlign: 'center' }}>Loading attendance data...</Box>
          ) : (
            <AttendanceTable
              employees={tabValue === 0 ? monthlyEmployees : labourEmployees}
              attendanceRecords={attendanceRecords}
              currentMonth={currentMonthDate}
              isSettingsBlocked={!canEdit}
              onToggleAttendance={handleToggleAttendance}
              searchQuery={searchQuery}
            />
          )}
        </Box>
      </Paper>

    </Box>
  );
};

export default AttendancePage;
