import React, { useEffect, useState, useContext } from 'react';
import { getSalesTargets, createSalesTarget, updateSalesTarget, deleteSalesTarget } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import { ToastContext } from '../App';
import { format } from 'date-fns';

export default function SalesTargets() {
  const showToast = useContext(ToastContext);
  const [targets, setTargets] = useState([]);
  const [wonValue, setWonValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title:'', target_value:'', period:'Monthly', start_date:'', end_date:'' });
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [{ data: t }, { data: deals }] = await Promise.all([
      getSalesTargets(),
      supabase.from('deals').select('value, stage').eq('stage', 'Won'),
    ]);
    setTargets(t || []);
    setWonValue(deals?.reduce((s, d) => s + (d.value || 0), 0) || 0);
    setLoading(false);
  };

  const save = async () => {
    if (!form.title || !form.target_value) return;
    await createSalesTarget({ ...form, target_value: parseFloat(form.target_value), current_value: 0 });
    showToast('Target created');
    setShowModal(false);
    setForm({ title:'', target_value:'', period:'Monthly', start_date:'', end_date:'' });
    load();
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this target?')) return;
    await deleteSalesTarget(id);
    showToast('Target deleted');
    load();
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div><h2>Sales Targets</h2><p>Track progress toward your goals</p></div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ New Target</button>
      </div>
      <div className="page-body">
        {/* Overall won */}
        <div className="card" style={{ marginBottom:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <div>
              <p style={{ fontSize:11, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.5px' }}>Total Revenue Won (All Time)</p>
              <p style={{ fontFamily:'Syne', fontSize:32, fontWeight:800, color:'#10b981', marginTop:4 }}>${wonValue.toLocaleString()}</p>
            </div>
            <div style={{ fontSize:40 }}>🏆</div>
          </div>
        </div>

        {targets.length === 0 ? (
          <div className="empty-state">
            <h3>No sales targets yet</h3>
            <p>Create a target to track your team's progress</p>
            <button className="btn btn-primary" style={{ marginTop:16 }} onClick={() => setShowModal(true)}>Create First Target</button>
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {targets.map(t => {
              const pct = Math.min(Math.round((wonValue / t.target_value) * 100), 100);
              const isHit = pct >= 100;
              return (
                <div key={t.id} className="card">
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                    <div>
                      <h3 style={{ fontSize:16 }}>{t.title} {isHit && '🎉'}</h3>
                      <p style={{ fontSize:12, color:'var(--text3)', marginTop:2 }}>{t.period} · {t.start_date && t.end_date ? `${format(new Date(t.start_date), 'dd MMM')} – ${format(new Date(t.end_date), 'dd MMM yyyy')}` : 'No date set'}</p>
                    </div>
                    <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                      <span style={{ fontFamily:'Syne', fontSize:20, fontWeight:700, color: isHit ? '#10b981' : 'var(--accent)' }}>{pct}%</span>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(t.id)}>✕</button>
                    </div>
                  </div>
                  <div className="progress-bar" style={{ height:12, marginBottom:10 }}>
                    <div className="progress-fill" style={{ width:`${pct}%`, background: isHit ? '#10b981' : pct > 60 ? 'var(--accent)' : '#3b82f6' }} />
                  </div>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:13 }}>
                    <span style={{ color:'var(--text3)' }}>Progress: <strong style={{ color:'var(--text)' }}>${wonValue.toLocaleString()}</strong></span>
                    <span style={{ color:'var(--text3)' }}>Target: <strong style={{ color:'var(--text)' }}>${t.target_value.toLocaleString()}</strong></span>
                    <span style={{ color:'var(--text3)' }}>Remaining: <strong style={{ color: isHit ? '#10b981' : '#f87171' }}>{isHit ? 'ACHIEVED ✓' : `$${(t.target_value - wonValue).toLocaleString()}`}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header"><h3>New Sales Target</h3><button className="btn btn-ghost btn-sm" onClick={() => setShowModal(false)}>✕</button></div>
            <div className="form-group"><label className="form-label">Title *</label><input className="input" value={form.title} onChange={e => set('title', e.target.value)} placeholder="Q2 Revenue Goal" /></div>
            <div className="form-group"><label className="form-label">Target Value (AUD) *</label><input type="number" className="input" value={form.target_value} onChange={e => set('target_value', e.target.value)} placeholder="50000" /></div>
            <div className="form-group"><label className="form-label">Period</label>
              <select className="select" value={form.period} onChange={e => set('period', e.target.value)}>
                {['Monthly','Quarterly','Yearly','Custom'].map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Start Date</label><input type="date" className="input" value={form.start_date} onChange={e => set('start_date', e.target.value)} /></div>
              <div className="form-group"><label className="form-label">End Date</label><input type="date" className="input" value={form.end_date} onChange={e => set('end_date', e.target.value)} /></div>
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save}>Create Target</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
