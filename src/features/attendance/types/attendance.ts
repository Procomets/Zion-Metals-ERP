export type AttendanceStatus = 'Present' | 'HF' | 'N' | 'P/N' | 'Absent';

export const ATTENDANCE_OPTIONS: Array<{
  status: AttendanceStatus;
  code: string;
  label: string;
  weight: number;
  bgColor: string;
  textColor: string;
}> = [
  { status: 'Present', code: 'P',   label: 'Present',              weight: 1,   bgColor: '#e8f5e9', textColor: '#2e7d32' },
  { status: 'HF',      code: 'HF',  label: 'Half Day',             weight: 0.5, bgColor: '#fef3c7', textColor: '#b45309' },
  { status: 'N',       code: 'N',   label: 'Night Shift',          weight: 1,   bgColor: '#ede9fe', textColor: '#5b21b6' },
  { status: 'P/N',     code: 'P/N', label: 'Present + Night Shift',weight: 2,   bgColor: '#e0f2fe', textColor: '#0369a1' },
  { status: 'Absent',  code: 'AB',  label: 'Absent',               weight: 0,   bgColor: '#ffebee', textColor: '#c62828' },
];

export const getAttendanceDayWeight = (status?: AttendanceStatus | string | null): number => {
  switch (status) {
    case 'Present':
      return 1;
    case 'HF':
      return 0.5;
    case 'N':
      return 1;
    case 'P/N':
      return 2;
    case 'Absent':
    default:
      return 0;
  }
};

export interface AttendanceRecord {
  id?: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  monthYear: string; // YYYY-MM
  status: AttendanceStatus;
  markedBy: string;
  updatedAt: any; // Firestore Timestamp
}

export interface AttendanceSettings {
  isBlocked: boolean;
  accessStartTime?: string;
  accessEndTime?: string;
  updatedAt?: any;
}
