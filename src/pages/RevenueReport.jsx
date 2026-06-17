import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import * as XLSX from 'xlsx';

const COLORS = ['#f59e0b','#10b981','#3b82f6','#8b5cf6','#ef4444'];
const TT_STYLE = { background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, fontSize:12 };

export default function RevenueReport() {
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('6');

  useEffect(() => { load(); }, [range]);

  const load = async () => {
    setLoading(true);
    const from = subMonths(new Date(), parseInt(range));
    const { data } = await supabase.from('deals').select('*, contacts(name, state, sector)').gte('created_at', from.toISOString()).order('created_at');
    setDeals(data || []);
    setLoading(false);
  };

  const exportExcel = () => {
    const rows = deals.map(d => ({
      Title: d.title,
      School: d.contacts?.name || '',
      State: d.contacts?.state || '',
      Value: d.value,
      Stage: d.stage,
      Probability: d.probability,
      'Expected Close': d.expected_close || '',
      Created: format(new Date(d.created_at), 'dd/MM/yyyy'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Revenue Report');
    XLSX.writeFile(wb, `MurriPay_Revenue_Report_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  // Monthly revenue
  const months = Array.from({ length: parseInt(range) }, (_, i) => {
    const d = subMonths(new Date(), parseInt(range) - 1 - i);
    return { month: format(d, 'MMM yy'), start: startOfMonth(d), end: endOfMonth(d) };
  });

  const monthlyData = months.map(m => {
    const won = deals.filter(d => d.stage === 'Won' && new Date(d.created_at) >= m.start && new Date(d.created_at) <= m.end);
    const pipeline = deals.filter(d => !['Won','Lost'].includes(d.stage) && new Date(d.created_at) >= m.start && new Date(d.created_at) <= m.end);
    return {
      month: m.month,
      won: won.reduce((s, d) => s + (d.value || 0), 0),
      pipeline: pipeline.reduce((s, d) => s + (d.value || 0), 0),
      count: won.length,
    };
  });

  const wonDeals = deals.filter(d => d.stage === 'Won');
  const totalWon = wonDeals.reduce((s, d) => s + (d.value || 0), 0);
  const totalPipeline = deals.filter(d => !['Won','Lost'].includes(d.stage)).reduce((s, d) => s + (d.value || 0), 0);
  const totalLost = deals.filter(d => d.stage === 'Lost').length;
  const winRate = deals.length ? Math.round((wonDeals.length / deals.length) * 100) : 0;
  const avgDeal = wonDeals.length ? Math.round(totalWon / wonDeals.length) : 0;

  // By state
  const byState = {};
  wonDeals.forEach(d => { byState[d.contacts?.state || 'Unknown'] = (byState[d.contacts?.state || 'Unknown'] || 0) + (d.value || 0); });
  const stateData = Object.entries(byState).map(([state, value]) => ({ state, value })).sort((a,b) => b.value - a.value);

  if (loading) return <div className="loading"><div className="spinner" /> Loading revenue data…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Revenue Report</h2>
          <p>Sales performance and deal analytics</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <select className="select" style={{ width:140 }} value={range} onChange={e => setRange(e.target.value)}>
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
          </select>
          <button className="btn btn-primary btn-sm" onClick={exportExcel}>⬇ Export Excel</button>
        </div>
      </div>
      <div className="page-body">
        <div className="stat-grid">
          <div className="stat-card green"><div className="stat-label">Total Revenue Won</div><div className="stat-value">${totalWon.toLocaleString()}</div><div className="stat-sub">{wonDeals.length} deals closed</div></div>
          <div className="stat-card blue"><div className="stat-label">Pipeline Value</div><div className="stat-value">${totalPipeline.toLocaleString()}</div><div className="stat-sub">Active opportunities</div></div>
          <div className="stat-card amber"><div className="stat-label">Win Rate</div><div className="stat-value">{winRate}%</div><div className="stat-sub">{totalLost} deals lost</div></div>
          <div className="stat-card purple"><div className="stat-label">Avg Deal Size</div><div className="stat-value">${avgDeal.toLocaleString()}</div><div className="stat-sub">Per won deal</div></div>
          <div className="stat-card amber"><div className="stat-label">Total Deals</div><div className="stat-value">{deals.length}</div><div className="stat-sub">In selected period</div></div>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
          <div className="card">
            <h3 style={{ fontSize:14, marginBottom:16 }}>Monthly Revenue Won</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} margin={{ left:-20 }}>
                <XAxis dataKey="month" tick={{ fill:'var(--text3)', fontSize:11 }} />
                <YAxis tick={{ fill:'var(--text3)', fontSize:11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={TT_STYLE} formatter={v => [`$${v.toLocaleString()}`, 'Won']} />
                <Bar dataKey="won" fill="#10b981" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="card">
            <h3 style={{ fontSize:14, marginBottom:16 }}>Pipeline vs Won</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={monthlyData} margin={{ left:-20 }}>
                <XAxis dataKey="month" tick={{ fill:'var(--text3)', fontSize:11 }} />
                <YAxis tick={{ fill:'var(--text3)', fontSize:11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={TT_STYLE} formatter={v => `$${v.toLocaleString()}`} />
                <Line type="monotone" dataKey="won" stroke="#10b981" strokeWidth={2} dot={false} name="Won" />
                <Line type="monotone" dataKey="pipeline" stroke="#3b82f6" strokeWidth={2} dot={false} name="Pipeline" strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <div className="card">
            <h3 style={{ fontSize:14, marginBottom:16 }}>Revenue by State</h3>
            {stateData.length === 0 ? <p style={{ color:'var(--text3)', fontSize:13 }}>No won deals yet</p> : (
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {stateData.map((s, i) => (
                  <div key={s.state}>
                    <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, marginBottom:4 }}>
                      <span>{s.state}</span><span style={{ color:'var(--accent2)', fontWeight:600 }}>${s.value.toLocaleString()}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width:`${(s.value / stateData[0].value) * 100}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card">
            <h3 style={{ fontSize:14, marginBottom:16 }}>Recent Won Deals</h3>
            {wonDeals.length === 0 ? <p style={{ color:'var(--text3)', fontSize:13 }}>No won deals yet</p> : (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {wonDeals.slice(0,8).map(d => (
                  <div key={d.id} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid var(--border)' }}>
                    <div>
                      <p style={{ fontSize:13, fontWeight:500 }}>{d.title}</p>
                      <p style={{ fontSize:11, color:'var(--text3)' }}>{d.contacts?.name}</p>
                    </div>
                    <p style={{ fontSize:13, color:'#10b981', fontWeight:600 }}>${(d.value||0).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
