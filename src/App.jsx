import React, { useState, useEffect, useCallback } from 'react';
import './index.css';
import { supabase, getCurrentUser } from './lib/supabase';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import Contacts from './pages/Contacts';
import ContactDetail from './pages/ContactDetail';
import Pipeline from './pages/Pipeline';
import Tasks from './pages/Tasks';
import CalendarView from './pages/CalendarView';
import EmailCenter from './pages/EmailCenter';
import Tickets from './pages/Tickets';
import ImportPage from './pages/ImportPage';
import MapView from './pages/MapView';
import RevenueReport from './pages/RevenueReport';
import SalesTargets from './pages/SalesTargets';
import AdminPanel from './pages/AdminPanel';

export const ToastContext = React.createContext(null);
export const UserContext = React.createContext(null);
export const ThemeContext = React.createContext(null);

const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

export default function App() {
  const [session, setSession] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState('dashboard');
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [overdueTasks, setOverdueTasks] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Session timeout - auto logout after 30 min inactivity
  const resetActivity = useCallback(() => setLastActivity(Date.now()), []);
  useEffect(() => {
    const events = ['mousedown','keydown','scroll','touchstart'];
    events.forEach(e => window.addEventListener(e, resetActivity));
    return () => events.forEach(e => window.removeEventListener(e, resetActivity));
  }, [resetActivity]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (session && Date.now() - lastActivity > SESSION_TIMEOUT) {
        supabase.auth.signOut();
        showToast('Session expired — please log in again', 'error');
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [session, lastActivity]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session) {
        const user = await getCurrentUser();
        setCurrentUser(user);
      }
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        const user = await getCurrentUser();
        setCurrentUser(user);
      } else {
        setCurrentUser(null);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const navigate = (p, id = null) => {
    setPage(p);
    setSelectedId(id);
    setSidebarOpen(false);
    window.scrollTo(0, 0);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    showToast('Logged out successfully');
  };

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  const isAdmin = currentUser?.profile?.role === 'admin';

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '▣', section: 'main' },
    { id: 'contacts', label: 'Schools', icon: '🏫', section: 'main' },
    { id: 'pipeline', label: 'Pipeline', icon: '◈', section: 'main' },
    { id: 'map', label: 'Map View', icon: '🗺', section: 'main' },
    { id: 'tasks', label: 'Tasks', icon: '✓', badge: overdueTasks || null, section: 'work' },
    { id: 'calendar', label: 'Calendar', icon: '📅', section: 'work' },
    { id: 'email', label: 'Email Centre', icon: '✉', section: 'work' },
    { id: 'tickets', label: 'Support Tickets', icon: '⊙', badge: openTickets || null, section: 'work' },
    { id: 'revenue', label: 'Revenue Report', icon: '📊', section: 'reports' },
    { id: 'targets', label: 'Sales Targets', icon: '🎯', section: 'reports' },
    { id: 'import', label: 'Import Schools', icon: '⬆', section: 'settings' },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin Panel', icon: '⚙', section: 'settings' }] : []),
  ];

  const sections = [
    { key: 'main', label: 'Overview' },
    { key: 'work', label: 'Work' },
    { key: 'reports', label: 'Reports' },
    { key: 'settings', label: 'Settings' },
  ];

  if (authLoading) return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', display:'flex', alignItems:'center', justifyContent:'center' }}>
      <div style={{ textAlign:'center' }}>
        <div className="spinner" style={{ margin:'0 auto 12px' }} />
        <p style={{ color:'var(--text3)', fontSize:13 }}>Loading MurriPay CRM…</p>
      </div>
    </div>
  );

  if (!session) return <LoginPage />;

  const userEmail = session?.user?.email || '';
  const userInitial = (currentUser?.profile?.full_name || userEmail).charAt(0).toUpperCase();
  const userName = currentUser?.profile?.full_name || userEmail;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <UserContext.Provider value={currentUser}>
        <ToastContext.Provider value={showToast}>
          <div className="app-layout">
            {/* Mobile toggle */}
            <button className="sidebar-toggle" onClick={() => setSidebarOpen(o => !o)}>☰</button>

            {/* Overlay for mobile */}
            {sidebarOpen && <div onClick={() => setSidebarOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:99 }} />}

            {/* Sidebar */}
            <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
              <div className="sidebar-logo">
                <h1>MurriPay</h1>
                <p>School CRM · v2.0</p>
              </div>
              <nav className="sidebar-nav">
                {sections.map(sec => {
                  const items = navItems.filter(n => n.section === sec.key);
                  if (!items.length) return null;
                  return (
                    <div key={sec.key} className="nav-section">
                      <div className="nav-label">{sec.label}</div>
                      {items.map(item => (
                        <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}>
                          <span style={{ fontSize:15 }}>{item.icon}</span>
                          {item.label}
                          {item.badge ? <span className="badge">{item.badge}</span> : null}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </nav>
              <div style={{ padding:'12px 16px', borderTop:'1px solid var(--border)' }}>
                {/* Theme toggle */}
                <button className="btn btn-ghost btn-sm" style={{ width:'100%', justifyContent:'center', marginBottom:8, fontSize:12 }} onClick={toggleTheme}>
                  {theme === 'dark' ? '☀ Light Mode' : '🌙 Dark Mode'}
                </button>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
                  <div style={{ width:32, height:32, borderRadius:'50%', background:'rgba(245,158,11,0.15)', border:'1px solid rgba(245,158,11,0.3)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, color:'var(--accent)', flexShrink:0 }}>{userInitial}</div>
                  <div style={{ minWidth:0 }}>
                    <p style={{ fontSize:12, color:'var(--text2)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{userName}</p>
                    <span className={`badge badge-${currentUser?.profile?.role || 'staff'}`} style={{ fontSize:10 }}>{currentUser?.profile?.role || 'staff'}</span>
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" style={{ width:'100%', justifyContent:'center', fontSize:12 }} onClick={handleLogout}>Sign Out</button>
              </div>
            </aside>

            {/* Main */}
            <main className="main-content">
              {page === 'dashboard' && <Dashboard navigate={navigate} setOverdueTasks={setOverdueTasks} setOpenTickets={setOpenTickets} />}
              {page === 'contacts' && <Contacts navigate={navigate} />}
              {page === 'contact_detail' && <ContactDetail id={selectedId} navigate={navigate} />}
              {page === 'pipeline' && <Pipeline navigate={navigate} />}
              {page === 'map' && <MapView navigate={navigate} />}
              {page === 'tasks' && <Tasks navigate={navigate} />}
              {page === 'calendar' && <CalendarView navigate={navigate} />}
              {page === 'email' && <EmailCenter navigate={navigate} />}
              {page === 'tickets' && <Tickets navigate={navigate} />}
              {page === 'revenue' && <RevenueReport navigate={navigate} />}
              {page === 'targets' && <SalesTargets navigate={navigate} />}
              {page === 'import' && <ImportPage navigate={navigate} />}
              {page === 'admin' && isAdmin && <AdminPanel navigate={navigate} />}
            </main>

            {toast && (
              <div className={`toast ${toast.type}`}>
                {toast.type === 'success' ? '✓ ' : '✕ '}{toast.msg}
              </div>
            )}
          </div>
        </ToastContext.Provider>
      </UserContext.Provider>
    </ThemeContext.Provider>
  );
}
