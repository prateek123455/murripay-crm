import React, { useEffect, useState, useContext } from 'react';
import { getTasks, updateTask, deleteTask } from '../lib/supabase';
import { ToastContext } from '../App';

const PRIORITIES = ['Low', 'Medium', 'High'];
const today = new Date().toISOString().split('T')[0];

export default function Tasks({ navigate }) {
  const showToast = useContext(ToastContext);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, overdue, today, pending

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await getTasks({});
    setTasks(data || []);
    setLoading(false);
  };

  const toggleDone = async (task) => {
    const newStatus = task.status === 'Done' ? 'Pending' : 'Done';
    await updateTask(task.id, { status: newStatus });
    showToast(newStatus === 'Done' ? 'Task completed ✓' : 'Task reopened');
    load();
  };

  const remove = async (id) => {
    await deleteTask(id);
    showToast('Task deleted');
    load();
  };

  const filtered = tasks.filter(t => {
    if (filter === 'overdue') return t.due_date < today && t.status !== 'Done';
    if (filter === 'today') return t.due_date === today;
    if (filter === 'pending') return t.status === 'Pending';
    if (filter === 'done') return t.status === 'Done';
    return true;
  });

  const overdueCount = tasks.filter(t => t.due_date && t.due_date < today && t.status !== 'Done').length;
  const todayCount = tasks.filter(t => t.due_date === today).length;
  const pendingCount = tasks.filter(t => t.status === 'Pending').length;

  if (loading) return <div className="loading"><div className="spinner" /> Loading tasks…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Tasks & Follow-ups</h2>
          <p>{pendingCount} pending · {overdueCount > 0 ? <span style={{ color: '#f87171' }}>{overdueCount} overdue</span> : '0 overdue'}</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('contacts')}>Add Task via Contact →</button>
      </div>

      <div className="page-body">
        {/* Filter tabs */}
        <div className="tabs" style={{ marginBottom: 20 }}>
          {[
            { k: 'all', label: `All (${tasks.length})` },
            { k: 'overdue', label: `⚠ Overdue (${overdueCount})`, color: overdueCount > 0 ? '#f87171' : undefined },
            { k: 'today', label: `Today (${todayCount})` },
            { k: 'pending', label: `Pending (${pendingCount})` },
            { k: 'done', label: 'Completed' },
          ].map(f => (
            <button key={f.k} className={`tab ${filter === f.k ? 'active' : ''}`} style={{ color: f.color && filter !== f.k ? f.color : undefined }} onClick={() => setFilter(f.k)}>{f.label}</button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <h3>{filter === 'overdue' ? '🎉 No overdue tasks!' : filter === 'done' ? 'No completed tasks' : 'No tasks found'}</h3>
            <p>Open a school contact to add tasks</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('contacts')}>Browse Schools</button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table>
              <thead>
                <tr>
                  <th style={{ width: 36 }}></th>
                  <th>Task</th>
                  <th>School</th>
                  <th>State</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => {
                  const isOverdue = t.due_date && t.due_date < today && t.status !== 'Done';
                  return (
                    <tr key={t.id} style={{ opacity: t.status === 'Done' ? 0.55 : 1 }}>
                      <td>
                        <input type="checkbox" checked={t.status === 'Done'} onChange={() => toggleDone(t)} style={{ width: 15, height: 15, cursor: 'pointer' }} />
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, textDecoration: t.status === 'Done' ? 'line-through' : 'none' }}>{t.title}</div>
                        {t.description && <div style={{ fontSize: 11, color: 'var(--text3)' }}>{t.description}</div>}
                      </td>
                      <td>
                        {t.contacts ? (
                          <button className="btn btn-ghost btn-sm" style={{ fontSize: 12 }} onClick={() => navigate('contact_detail', t.contact_id)}>
                            {t.contacts.name.length > 30 ? t.contacts.name.slice(0, 30) + '…' : t.contacts.name}
                          </button>
                        ) : '—'}
                      </td>
                      <td style={{ fontSize: 12 }}>{t.contacts?.state || '—'}</td>
                      <td><span className={`badge badge-${t.priority.toLowerCase()}`}>{t.priority}</span></td>
                      <td>
                        <span style={{ fontSize: 12, color: isOverdue ? '#f87171' : 'var(--text2)' }}>
                          {isOverdue ? '⚠ ' : ''}{t.due_date || '—'}
                        </span>
                      </td>
                      <td><span className={`badge badge-${t.status.toLowerCase()}`}>{t.status}</span></td>
                      <td>
                        <button className="btn btn-danger btn-sm btn-icon" onClick={() => remove(t.id)} title="Delete">✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
