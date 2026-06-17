import React, { useEffect, useState, useContext } from 'react';
import { getTickets, updateTicket, closeTicket } from '../lib/supabase';
import { ToastContext } from '../App';
import { formatDistanceToNow } from 'date-fns';

const PRIORITIES = ['Low','Medium','High'];

export default function Tickets({ navigate }) {
  const showToast = useContext(ToastContext);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Open');

  useEffect(() => { load(); }, [filter]);

  const load = async () => {
    setLoading(true);
    const { data } = await getTickets({ status: filter === 'all' ? undefined : filter });
    setTickets(data || []);
    setLoading(false);
  };

  const toggle = async (ticket) => {
    if (ticket.status === 'Open') {
      await closeTicket(ticket.id, ticket.created_at);
      showToast('Ticket closed — response time logged');
    } else {
      await updateTicket(ticket.id, { status:'Open', resolved_at:null, response_time_hours:null });
      showToast('Ticket reopened');
    }
    load();
  };

  const setPriority = async (id, priority) => {
    await updateTicket(id, { priority });
    showToast('Priority updated'); load();
  };

  const avgResponseTime = tickets.filter(t => t.response_time_hours).length > 0
    ? (tickets.filter(t => t.response_time_hours).reduce((s, t) => s + t.response_time_hours, 0) / tickets.filter(t => t.response_time_hours).length).toFixed(1)
    : null;

  return (
    <div>
      <div className="page-header">
        <div><h2>Support Tickets</h2><p>Manage school support requests{avgResponseTime ? ` · Avg response: ${avgResponseTime}h` : ''}</p></div>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('contacts')}>Add Ticket via Contact →</button>
      </div>
      <div className="page-body">
        {avgResponseTime && (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginBottom:20 }}>
            <div className="stat-card green"><div className="stat-label">Avg Response Time</div><div className="stat-value">{avgResponseTime}h</div></div>
            <div className="stat-card blue"><div className="stat-label">Open Tickets</div><div className="stat-value">{tickets.filter(t=>t.status==='Open').length}</div></div>
            <div className="stat-card amber"><div className="stat-label">Closed Tickets</div><div className="stat-value">{tickets.filter(t=>t.status==='Closed').length}</div></div>
          </div>
        )}

        <div className="tabs">
          {['Open','Closed','all'].map(f => (
            <button key={f} className={`tab ${filter===f ? 'active' : ''}`} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f}</button>
          ))}
        </div>

        {loading ? <div className="loading"><div className="spinner" /></div>
        : tickets.length === 0 ? (
          <div className="empty-state">
            <h3>{filter === 'Open' ? '🎉 No open tickets!' : 'No tickets found'}</h3>
            <button className="btn btn-primary" style={{ marginTop:16 }} onClick={() => navigate('contacts')}>Browse Schools</button>
          </div>
        ) : (
          <div className="card" style={{ padding:0 }}>
            <table>
              <thead><tr><th>Title</th><th>School</th><th>Priority</th><th>Status</th><th>Response Time</th><th>Created</th><th></th></tr></thead>
              <tbody>
                {tickets.map(t => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight:500 }}>{t.title}</div>
                      {t.description && <div style={{ fontSize:11, color:'var(--text3)' }}>{t.description.slice(0,50)}{t.description.length>50?'…':''}</div>}
                    </td>
                    <td>{t.contacts ? <button className="btn btn-ghost btn-sm" style={{ fontSize:12 }} onClick={() => navigate('contact_detail', t.contact_id)}>{t.contacts.name.length>25 ? t.contacts.name.slice(0,25)+'…' : t.contacts.name}</button> : '—'}</td>
                    <td><select className="select" style={{ width:90, padding:'4px 8px', fontSize:12 }} value={t.priority} onChange={e => setPriority(t.id, e.target.value)}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></td>
                    <td><span className={`badge badge-${t.status.toLowerCase()}`}>{t.status}</span></td>
                    <td style={{ fontSize:12 }}>
                      {t.response_time_hours ? (
                        <span style={{ color: t.response_time_hours < 24 ? '#10b981' : t.response_time_hours < 72 ? 'var(--accent)' : '#f87171' }}>
                          {t.response_time_hours < 1 ? '<1h' : `${t.response_time_hours}h`}
                        </span>
                      ) : t.status === 'Open' ? (
                        <span style={{ color:'var(--text3)' }}>{formatDistanceToNow(new Date(t.created_at), { addSuffix:false })} open</span>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize:12, color:'var(--text3)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => toggle(t)}>{t.status==='Open' ? 'Close' : 'Reopen'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
