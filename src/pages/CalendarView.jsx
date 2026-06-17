import React, { useEffect, useState } from 'react';
import { getTasks, updateTask } from '../lib/supabase';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isToday, isSameDay, addMonths, subMonths } from 'date-fns';

export default function CalendarView({ navigate }) {
  const [tasks, setTasks] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await getTasks({});
    setTasks(data || []);
    setLoading(false);
  };

  const getDays = () => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const days = []; let d = start;
    while (d <= end) { days.push(d); d = addDays(d, 1); }
    return days;
  };

  const tasksOnDay = (day) => tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date + 'T00:00:00'), day));
  const today = new Date().toISOString().split('T')[0];

  const dayTasks = selected ? tasksOnDay(selected) : [];

  if (loading) return <div className="loading"><div className="spinner" /> Loading calendar…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Calendar</h2>
          <p>Tasks and follow-ups by date</p>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setCurrentDate(subMonths(currentDate, 1))}>← Prev</button>
          <span style={{ fontFamily:'Syne', fontWeight:700, fontSize:16 }}>{format(currentDate, 'MMMM yyyy')}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>Next →</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setCurrentDate(new Date())}>Today</button>
        </div>
      </div>
      <div className="page-body">
        <div style={{ display:'grid', gridTemplateColumns: selected ? '1fr 300px' : '1fr', gap:16 }}>
          <div>
            <div className="calendar-grid" style={{ marginBottom:4 }}>
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
                <div key={d} className="cal-header">{d}</div>
              ))}
            </div>
            <div className="calendar-grid">
              {getDays().map((day, i) => {
                const dayTasks = tasksOnDay(day);
                const isCurrentMonth = isSameMonth(day, currentDate);
                const isTodayDay = isToday(day);
                const isSelected = selected && isSameDay(day, selected);
                return (
                  <div
                    key={i}
                    className={`cal-day ${!isCurrentMonth ? 'other-month' : ''} ${isTodayDay ? 'today' : ''}`}
                    style={{ cursor:'pointer', background: isSelected ? 'rgba(245,158,11,0.05)' : undefined, borderColor: isSelected ? 'var(--accent)' : undefined }}
                    onClick={() => setSelected(isSameDay(day, selected) ? null : day)}
                  >
                    <div className="cal-day-num" style={{ color: isTodayDay ? 'var(--accent)' : undefined }}>{format(day, 'd')}</div>
                    {dayTasks.slice(0, 3).map(t => (
                      <div key={t.id} className={`cal-task ${t.status === 'Done' ? 'done' : t.due_date < today ? 'overdue' : ''}`} title={t.title}>
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > 3 && <div style={{ fontSize:10, color:'var(--text3)' }}>+{dayTasks.length - 3} more</div>}
                  </div>
                );
              })}
            </div>
          </div>

          {selected && (
            <div className="card" style={{ alignSelf:'start' }}>
              <h3 style={{ fontSize:15, marginBottom:4 }}>{format(selected, 'EEEE, MMMM d')}</h3>
              <p style={{ fontSize:12, color:'var(--text3)', marginBottom:16 }}>{dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}</p>
              {dayTasks.length === 0 ? (
                <p style={{ fontSize:13, color:'var(--text3)' }}>No tasks on this day</p>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                  {dayTasks.map(t => (
                    <div key={t.id} style={{ background:'var(--surface2)', borderRadius:8, padding:'10px 12px' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                        <input type="checkbox" checked={t.status === 'Done'} onChange={async () => {
                          await updateTask(t.id, { status: t.status === 'Done' ? 'Pending' : 'Done' });
                          load();
                        }} style={{ cursor:'pointer' }} />
                        <span style={{ fontSize:13, fontWeight:500, textDecoration: t.status === 'Done' ? 'line-through' : 'none', color: t.status === 'Done' ? 'var(--text3)' : 'var(--text)' }}>{t.title}</span>
                      </div>
                      {t.contacts?.name && (
                        <button className="btn btn-ghost btn-sm" style={{ fontSize:11, marginTop:4 }} onClick={() => navigate('contact_detail', t.contact_id)}>
                          🏫 {t.contacts.name}
                        </button>
                      )}
                      <div style={{ marginTop:6 }}>
                        <span className={`badge badge-${t.priority?.toLowerCase()}`}>{t.priority}</span>
                        <span className={`badge badge-${t.status?.toLowerCase()}`} style={{ marginLeft:4 }}>{t.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Legend */}
        <div style={{ display:'flex', gap:16, marginTop:16, fontSize:12, color:'var(--text3)' }}>
          <span><span style={{ background:'rgba(245,158,11,0.15)', color:'var(--accent)', padding:'1px 6px', borderRadius:4, marginRight:4 }}>■</span>Pending</span>
          <span><span style={{ background:'rgba(239,68,68,0.15)', color:'#f87171', padding:'1px 6px', borderRadius:4, marginRight:4 }}>■</span>Overdue</span>
          <span><span style={{ background:'rgba(16,185,129,0.1)', color:'#34d399', padding:'1px 6px', borderRadius:4, marginRight:4 }}>■</span>Done</span>
        </div>
      </div>
    </div>
  );
}
