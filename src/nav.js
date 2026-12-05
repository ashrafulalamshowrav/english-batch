import { createContext, useContext } from 'react';

export const TABS = [
  { k: 'home', label: 'Home', icon: '🏠', color: '#1a5fd0' },
  { k: 'students', label: 'Students', icon: '👥', color: '#7b3fe4' },
  { k: 'attendance', label: 'Attendance', icon: '✅', color: '#1e8e3e' },
  { k: 'exams', label: 'Exams', icon: '📝', color: '#e8710a' },
  { k: 'reports', label: 'Reports', icon: '📊', color: '#0b8f9e' },
  { k: 'fees', label: 'Fees', icon: '💰', color: '#c2185b' },
  { k: 'settings', label: 'Settings', icon: '⚙️', color: '#5f6b7a' }
];

export const NavCtx = createContext(null);
/** go(tabKey, selection) switches tab; selection = { batch?, examId? } is read by the target page */
export const useNav = () => useContext(NavCtx);
