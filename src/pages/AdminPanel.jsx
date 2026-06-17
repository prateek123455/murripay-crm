import React, { useEffect, useState, useContext } from 'react';
import { getAllUsers, updateUserRole, updateUserName, detectDuplicates } from '../lib/supabase';
import { ToastContext, UserContext } from '../App';

export default function AdminPanel() {
  const showToast = useContext(ToastContext);
  const currentUser = useContext(UserContext);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dupeCount, setDupeCount] = useState(null);
  const [detecting, setDetecting] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await getAllUsers();
    setUsers(data || []);
    setLoading(false);
  };

  const changeRole = async (userId, role) => {
    await updateUserRole(userId, role);
    showToast(`Role updated to ${role}`);
    load();
  };

  const runDupeDetection = async () => {
    setDetecting(true);
    const count = await detectDuplicates();
    setDupeCount(count);
    setDetecting(false);
    showToast(count > 0 ? `Found ${count} potential duplicates — flagged in database` : 'No duplicates found ✓');
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div><h2>Admin Panel</h2><p>Manage team members and system settings</p></div>
      </div>
      <div className="page-body">
        {/* Team management */}
        <div className="card" style={{ marginBottom:16 }}>
          <h3 style={{ fontSize:15, marginBottom:16 }}>👥 Team Members</h3>
          <table>
            <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontSize:13 }}>{u.email}</td>
                  <td style={{ fontSize:13 }}>{u.full_name || <span style={{ color:'var(--text3)' }}>—</span>}</td>
                  <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                  <td style={{ fontSize:12, color:'var(--text3)' }}>{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>
                    {u.id !== currentUser?.id && (
                      <select className="select" style={{ width:120, padding:'4px 8px', fontSize:12 }} value={u.role} onChange={e => changeRole(u.id, e.target.value)}>
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                      </select>
                    )}
                    {u.id === currentUser?.id && <span style={{ fontSize:12, color:'var(--text3)' }}>You</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop:14, padding:'12px 16px', background:'var(--surface2)', borderRadius:8, fontSize:13, color:'var(--text2)' }}>
            <strong>How to add new employees:</strong> Go to Supabase → Authentication → Users → Add User. They will automatically appear here after their first login.
          </div>
        </div>

        {/* Duplicate detection */}
        <div className="card" style={{ marginBottom:16 }}>
          <h3 style={{ fontSize:15, marginBottom:8 }}>🔍 Duplicate School Detection</h3>
          <p style={{ fontSize:13, color:'var(--text2)', marginBottom:16 }}>Scan the database for schools with duplicate emails or names and flag them.</p>
          {dupeCount !== null && (
            <div style={{ marginBottom:14, padding:'10px 14px', background: dupeCount > 0 ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)', border:`1px solid ${dupeCount > 0 ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'}`, borderRadius:8, fontSize:13 }}>
              {dupeCount > 0 ? `⚠ Found ${dupeCount} potential duplicate schools — they are now flagged in the database.` : '✓ No duplicates found — your database is clean!'}
            </div>
          )}
          <button className="btn btn-ghost" onClick={runDupeDetection} disabled={detecting}>
            {detecting ? 'Scanning…' : '🔍 Run Duplicate Detection'}
          </button>
        </div>

        {/* Security info */}
        <div className="card">
          <h3 style={{ fontSize:15, marginBottom:12 }}>🔐 Security Settings</h3>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[
              { label:'Authentication', value:'Email & Password (Supabase Auth)', status:'✓ Active' },
              { label:'Session Timeout', value:'30 minutes of inactivity', status:'✓ Active' },
              { label:'Row Level Security', value:'All tables protected — authenticated users only', status:'✓ Active' },
              { label:'Data Encryption', value:'Supabase encrypts data at rest and in transit (TLS)', status:'✓ Active' },
              { label:'Password Reset', value:'Email-based reset link via Supabase Auth', status:'✓ Active' },
              { label:'Two-Factor Auth', value:'Not configured — can be enabled in Supabase Auth settings', status:'○ Optional' },
            ].map(item => (
              <div key={item.label} style={{ display:'flex', justifyContent:'space-between', padding:'10px 14px', background:'var(--surface2)', borderRadius:8 }}>
                <div>
                  <p style={{ fontSize:13, fontWeight:500 }}>{item.label}</p>
                  <p style={{ fontSize:12, color:'var(--text3)', marginTop:2 }}>{item.value}</p>
                </div>
                <span style={{ fontSize:12, color: item.status.startsWith('✓') ? '#10b981' : 'var(--text3)', alignSelf:'center' }}>{item.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
