import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

const COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316', '#84cc16'];
const STAGE_COLORS = { Lead: '#64748b', Contacted: '#3b82f6', Proposal: '#f59e0b', Won: '#10b981', Lost: '#ef4444' };

export default function Dashboard({ navigate, setOverdueTasks, setOpenTickets }) {
  const [stats, setStats] = useState(null);
  const [stateData, setStateData] = useState([]);
  const [stageData, setStageData] = useState([]);
  const [sectorData, setSectorData] = useState([]);
  const [recentTasks, setRecentTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    try {
      const [
        { count: totalContacts },
        { data: contacts },
        { data: tasks },
        { data: deals },
        { count: openTickets },
        { data: recentTasksData },
      ] = await Promise.all([
        supabase.from('contacts').select('*', { count: 'exact', head: true }),
        supabase.from('contacts').select('state, sector, pipeline_stage'),
        supabase.from('tasks').select('status, due_date, priority'),
        supabase.from('deals').select('stage, value'),
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('status', 'Open'),
        supabase.from('tasks').select('*, contacts(name)').eq('status', 'Pending').order('due_date').limit(5),
      ]);

      const overdue = tasks?.filter(t => t.status !== 'Done' && t.due_date && t.due_date < new Date().toISOString().split('T')[0]).length || 0;
      setOverdueTasks(overdue);
      setOpenTickets(openTickets || 0);

      const totalDeals = deals?.length || 0;
      const wonDeals = deals?.filter(d => d.stage === 'Won').length || 0;
      const pipelineValue = deals?.filter(d => !['Won','Lost'].includes(d.stage)).reduce((s, d) => s + (d.value || 0), 0) || 0;

      setStats({ totalContacts, overdue, totalDeals, wonDeals, pipelineValue, openTickets });

      // State breakdown
      const stateMap = {};
      contacts?.forEach(c => { stateMap[c.state] = (stateMap[c.state] || 0) + 1; });
      setStateData(Object.entries(stateMap).map(([state, count]) => ({ state, count })).sort((a, b) => b.count - a.count));

      // Stage breakdown
      const stageMap = { Lead: 0, Contacted: 0, Proposal: 0, Won: 0, Lost: 0 };
      contacts?.forEach(c => { if (stageMap[c.pipeline_stage] !== undefined) stageMap[c.pipeline_stage]++; });
      setStageData(Object.entries(stageMap).map(([stage, count]) => ({ stage, count })));

      // Sector breakdown
      const sectorMap = {};
      contacts?.forEach(c => { sectorMap[c.sector] = (sectorMap[c.sector] || 0) + 1; });
      setSectorData(Object.entries(sectorMap).map(([name, value]) => ({ name, value })));

      setRecentTasks(recentTasksData || []);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  if (loading) return <div className="loading"><div className="spinner" /> Loading dashboard…</div>;

  const today = new Date().toISOString().split('T')[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>
          <p>MurriPay School CRM Overview</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('contacts')}>View All Schools →</button>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="stat-grid">
          <div className="stat-card amber">
            <div className="stat-label">Total Schools</div>
            <div className="stat-value">{stats?.totalContacts?.toLocaleString() || 0}</div>
            <div className="stat-sub">Australian schools loaded</div>
          </div>
          <div className="stat-card red">
            <div className="stat-label">Overdue Tasks</div>
            <div className="stat-value">{stats?.overdue || 0}</div>
            <div className="stat-sub" style={{ cursor: 'pointer', color: '#f87171' }} onClick={() => navigate('tasks')}>View tasks →</div>
          </div>
          <div className="stat-card green">
            <div className="stat-label">Active Deals</div>
            <div className="stat-value">{stats?.totalDeals || 0}</div>
            <div className="stat-sub">{stats?.wonDeals || 0} won</div>
          </div>
          <div className="stat-card blue">
            <div className="stat-label">Pipeline Value</div>
            <div className="stat-value">${((stats?.pipelineValue || 0) / 1000).toFixed(0)}k</div>
            <div className="stat-sub">Active opportunities</div>
          </div>
          <div className="stat-card red">
            <div className="stat-label">Open Tickets</div>
            <div className="stat-value">{stats?.openTickets || 0}</div>
            <div className="stat-sub" style={{ cursor: 'pointer', color: '#f87171' }} onClick={() => navigate('tickets')}>View tickets →</div>
          </div>
        </div>

        {/* Charts */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div className="card">
            <h3 style={{ fontSize: 14, marginBottom: 16 }}>Schools by State</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stateData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                <XAxis dataKey="state" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d47', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 14, marginBottom: 16 }}>Pipeline by Stage</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={stageData} dataKey="count" nameKey="stage" cx="50%" cy="50%" outerRadius={80} label={({ stage, count }) => count > 0 ? `${stage} (${count})` : ''} labelLine={false}>
                  {stageData.map((entry, i) => (
                    <Cell key={i} fill={STAGE_COLORS[entry.stage] || COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d47', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Tasks + Sector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <h3 style={{ fontSize: 14 }}>Upcoming Tasks</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('tasks')}>View All</button>
            </div>
            {recentTasks.length === 0 ? (
              <p style={{ color: 'var(--text3)', fontSize: 13 }}>No pending tasks. Great job!</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentTasks.map(t => (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</p>
                      <p style={{ fontSize: 11, color: 'var(--text3)' }}>{t.contacts?.name}</p>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span className={`badge badge-${t.priority?.toLowerCase()}`}>{t.priority}</span>
                      <p style={{ fontSize: 11, color: t.due_date < today ? '#f87171' : 'var(--text3)', marginTop: 2 }}>
                        {t.due_date ? (t.due_date < today ? '⚠ Overdue' : t.due_date) : 'No date'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ fontSize: 14, marginBottom: 14 }}>Schools by Sector</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={sectorData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                  {sectorData.map((entry, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d47', borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
