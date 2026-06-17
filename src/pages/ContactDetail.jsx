import React, { useEffect, useState, useContext } from 'react';
import { getContact, updateContact, getTasks, createTask, updateTask, deleteTask, getEmails, logEmail, getTickets, createTicket, updateTicket, closeTicket, getActivities, logActivity, createDeal, getDeals, updateDeal, deleteDeal } from '../lib/supabase';
import { ToastContext, UserContext } from '../App';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

const STAGES = ['Lead','Contacted','Proposal','Won','Lost'];
const PRIORITIES = ['Low','Medium','High'];
const today = () => new Date().toISOString().split('T')[0];

export default function ContactDetail({ id, navigate }) {
  const showToast = useContext(ToastContext);
  const currentUser = useContext(UserContext);
  const [contact, setContact] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [emails, setEmails] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [activities, setActivities] = useState([]);
  const [deals, setDeals] = useState([]);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showDealModal, setShowDealModal] = useState(false);
  const [editNotes, setEditNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [newTag, setNewTag] = useState('');

  useEffect(() => { if (id) load(); }, [id]);

  const load = async () => {
    setLoading(true);
    const [{ data:c }, { data:t }, { data:e }, { data:tk }, { data:a }, { data:d }] = await Promise.all([
      getContact(id), getTasks({ contactId:id }), getEmails(id), getTickets({ contactId:id }), getActivities(id), getDeals(id),
    ]);
    setContact(c); setTasks(t||[]); setEmails(e||[]); setTickets(tk||[]); setActivities(a||[]); setDeals(d||[]);
    setNotes(c?.notes || '');
    setLoading(false);
  };

  const handleStageChange = async (stage) => {
    await updateContact(id, { pipeline_stage:stage });
    await logActivity(id, 'Stage Change', `Pipeline moved to ${stage}`, currentUser?.email);
    showToast(`Stage → ${stage}`); load();
  };

  const saveNotes = async () => {
    await updateContact(id, { notes });
    await logActivity(id, 'Note', 'Notes updated', currentUser?.email);
    showToast('Notes saved'); setEditNotes(false); load();
  };

  const addTag = async () => {
    if (!newTag.trim()) return;
    const tags = [...(contact.tags || []), newTag.trim()];
    await updateContact(id, { tags });
    showToast(`Tag "${newTag}" added`); setNewTag(''); load();
  };

  const removeTag = async (tag) => {
    const tags = (contact.tags || []).filter(t => t !== tag);
    await updateContact(id, { tags }); load();
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(20); doc.setTextColor(245, 158, 11);
    doc.text('MurriPay CRM', 14, 20);
    doc.setFontSize(14); doc.setTextColor(0, 0, 0);
    doc.text(`School Report: ${contact.name}`, 14, 30);
    doc.setFontSize(10); doc.setTextColor(100, 100, 100);
    doc.text(`Generated: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 14, 37);

    autoTable(doc, {
      startY: 44,
      head: [['Field', 'Value']],
      body: [
        ['School Name', contact.name],
        ['Suburb', contact.suburb || '—'],
        ['State', contact.state || '—'],
        ['Postcode', contact.postcode || '—'],
        ['Sector', contact.sector || '—'],
        ['Type', contact.type || '—'],
        ['Year Range', contact.year_range || '—'],
        ['Email', contact.email || '—'],
        ['Website', contact.website || '—'],
        ['Total Enrolments', contact.enrolments || '—'],
        ['ICSEA', contact.icsea || '—'],
        ['Geolocation', contact.geolocation || '—'],
        ['Pipeline Stage', contact.pipeline_stage || 'Lead'],
        ['Tags', (contact.tags || []).join(', ') || '—'],
      ],
      theme: 'striped',
    });

    if (tasks.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Tasks', 'Priority', 'Due Date', 'Status']],
        body: tasks.map(t => [t.title, t.priority, t.due_date || '—', t.status]),
        theme: 'striped',
      });
    }

    if (deals.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Deals', 'Value', 'Stage', 'Close Date']],
        body: deals.map(d => [d.title, `$${(d.value||0).toLocaleString()}`, d.stage, d.expected_close || '—']),
        theme: 'striped',
      });
    }

    if (notes) {
      doc.addPage();
      doc.setFontSize(12); doc.text('Notes', 14, 20);
      doc.setFontSize(10); doc.setTextColor(60, 60, 60);
      const lines = doc.splitTextToSize(notes, 180);
      doc.text(lines, 14, 30);
    }

    doc.save(`MurriPay_${contact.name.replace(/\s+/g,'_')}_Report.pdf`);
    showToast('PDF exported');
  };

  if (loading) return <div className="loading"><div className="spinner" /> Loading school profile…</div>;
  if (!contact) return <div className="page-body"><p>School not found.</p><button className="btn btn-ghost" onClick={() => navigate('contacts')}>← Back</button></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <button className="btn btn-ghost btn-sm" style={{ marginBottom:8 }} onClick={() => navigate('contacts')}>← All Schools</button>
          <h2>{contact.name}</h2>
          <p>{contact.suburb}, {contact.state} {contact.postcode} · {contact.sector} · {contact.type}</p>
          <div style={{ display:'flex', gap:4, flexWrap:'wrap', marginTop:6 }}>
            {(contact.tags || []).map(tag => (
              <span key={tag} className="tag">{tag}<span className="tag-remove" onClick={() => removeTag(tag)}>✕</span></span>
            ))}
            <div style={{ display:'flex', gap:4 }}>
              <input className="input" value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="Add tag…" style={{ width:100, padding:'2px 8px', fontSize:11 }} onKeyDown={e => e.key === 'Enter' && addTag()} />
              {newTag && <button className="btn btn-ghost btn-sm" style={{ fontSize:11 }} onClick={addTag}>+</button>}
            </div>
          </div>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={exportPDF}>📄 Export PDF</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowTaskModal(true)}>+ Task</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowEmailModal(true)}>+ Email</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowTicketModal(true)}>+ Ticket</button>
          <button className="btn btn-primary btn-sm" onClick={() => setShowDealModal(true)}>+ Deal</button>
        </div>
      </div>

      <div className="page-body">
        <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:14, marginBottom:20 }}>
          <div className="card">
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14 }}>
              {[['Email', contact.email, 'email'], ['Website', contact.website ? 'Visit ↗' : '—', 'link'], ['Year Range', contact.year_range], ['Enrolments', contact.enrolments], ['ICSEA', contact.icsea], ['Geolocation', contact.geolocation]].map(([label, val, type]) => (
                <div key={label}><div style={{ fontSize:11, color:'var(--text3)' }}>{label}</div>
                  <div style={{ fontSize:13, marginTop:2 }}>
                    {type === 'email' ? (val ? <a href={`mailto:${val}`} style={{ color:'var(--accent3)' }}>{val}</a> : '—')
                     : type === 'link' ? (contact.website ? <a href={contact.website} target="_blank" rel="noreferrer" style={{ color:'var(--accent3)' }}>Visit ↗</a> : '—')
                     : val || '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize:11, color:'var(--text3)', marginBottom:10 }}>PIPELINE STAGE</div>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {STAGES.map(s => (
                <button key={s} className={`btn btn-sm ${contact.pipeline_stage===s ? 'btn-primary' : 'btn-ghost'}`} style={{ justifyContent:'flex-start' }} onClick={() => handleStageChange(s)}>
                  {contact.pipeline_stage===s ? '● ' : '○ '}{s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="tabs">
          {['overview','tasks','deals','emails','tickets','activity'].map(t => (
            <button key={t} className={`tab ${tab===t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t.charAt(0).toUpperCase()+t.slice(1)}
              {t==='tasks' && tasks.filter(x=>x.status!=='Done').length>0 && <span style={{ marginLeft:5, background:'var(--accent)', color:'#000', borderRadius:999, padding:'0 5px', fontSize:10 }}>{tasks.filter(x=>x.status!=='Done').length}</span>}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="card">
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
              <h3 style={{ fontSize:14 }}>Notes</h3>
              {!editNotes ? <button className="btn btn-ghost btn-sm" onClick={() => setEditNotes(true)}>Edit</button>
                : <div style={{ display:'flex', gap:8 }}><button className="btn btn-ghost btn-sm" onClick={() => setEditNotes(false)}>Cancel</button><button className="btn btn-primary btn-sm" onClick={saveNotes}>Save</button></div>}
            </div>
            {editNotes ? <textarea className="textarea" value={notes} onChange={e => setNotes(e.target.value)} style={{ minHeight:120 }} />
              : <p style={{ fontSize:13, color:notes?'var(--text)':'var(--text3)', whiteSpace:'pre-wrap' }}>{notes || 'No notes yet. Click Edit to add some.'}</p>}
          </div>
        )}

        {tab === 'tasks' && (
          <div>
            <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:12 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setShowTaskModal(true)}>+ Add Task</button>
            </div>
            {tasks.length === 0 ? <div className="empty-state"><h3>No tasks yet</h3></div> : (
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {tasks.map(t => <TaskRow key={t.id} task={t} onUpdate={load} showToast={showToast} />)}
              </div>
            )}
          </div>
        )}

        {tab === 'deals' && (
          <div>
            <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:12 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setShowDealModal(true)}>+ Add Deal</button>
            </div>
            {deals.length === 0 ? <div className="empty-state"><h3>No deals yet</h3></div> : (
              <div className="card" style={{ padding:0 }}>
                <table>
                  <thead><tr><th>Title</th><th>Value</th><th>Stage</th><th>Close Date</th><th>Probability</th><th></th></tr></thead>
                  <tbody>
                    {deals.map(d => (
                      <tr key={d.id}>
                        <td style={{ fontWeight:500 }}>{d.title}</td>
                        <td style={{ color:'#10b981', fontWeight:600 }}>${(d.value||0).toLocaleString()}</td>
                        <td><span className={`badge badge-${d.stage.toLowerCase()}`}>{d.stage}</span></td>
                        <td style={{ fontSize:12, color:'var(--text3)' }}>{d.expected_close || '—'}</td>
                        <td style={{ fontSize:12 }}>{d.probability}%</td>
                        <td><button className="btn btn-danger btn-sm" onClick={async () => { await deleteDeal(d.id); showToast('Deal deleted'); load(); }}>✕</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'emails' && (
          <div>
            <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:12 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setShowEmailModal(true)}>+ Log Email</button>
            </div>
            {emails.length === 0 ? <div className="empty-state"><h3>No emails logged</h3></div> : (
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {emails.map(e => (
                  <div key={e.id} className="card" style={{ padding:'14px 18px' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                      <strong style={{ fontSize:13 }}>{e.subject}</strong>
                      <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        {e.status === 'Scheduled' && <span className="badge badge-pending">Scheduled</span>}
                        <span style={{ fontSize:11, color:'var(--text3)' }}>{new Date(e.sent_at || e.scheduled_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <p style={{ fontSize:12, color:'var(--text2)', whiteSpace:'pre-wrap' }}>{e.body.slice(0,200)}{e.body.length>200?'…':''}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'tickets' && (
          <div>
            <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:12 }}>
              <button className="btn btn-primary btn-sm" onClick={() => setShowTicketModal(true)}>+ New Ticket</button>
            </div>
            {tickets.length === 0 ? <div className="empty-state"><h3>No tickets</h3></div> : (
              <div className="card" style={{ padding:0 }}>
                <table>
                  <thead><tr><th>Title</th><th>Priority</th><th>Status</th><th>Response Time</th><th></th></tr></thead>
                  <tbody>
                    {tickets.map(tk => (
                      <tr key={tk.id}>
                        <td>{tk.title}</td>
                        <td><span className={`badge badge-${tk.priority.toLowerCase()}`}>{tk.priority}</span></td>
                        <td><span className={`badge badge-${tk.status.toLowerCase()}`}>{tk.status}</span></td>
                        <td style={{ fontSize:12, color:'var(--text3)' }}>{tk.response_time_hours ? `${tk.response_time_hours}h` : '—'}</td>
                        <td><button className="btn btn-ghost btn-sm" onClick={async () => { if (tk.status==='Open') { await closeTicket(tk.id, tk.created_at); } else { await updateTicket(tk.id, { status:'Open' }); } showToast(`Ticket ${tk.status==='Open'?'closed':'reopened'}`); load(); }}>{tk.status==='Open'?'Close':'Reopen'}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'activity' && (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {activities.length === 0 ? <div className="empty-state"><h3>No activity yet</h3></div>
              : activities.map(a => (
                <div key={a.id} style={{ display:'flex', gap:12, padding:'10px 0', borderBottom:'1px solid var(--border)' }}>
                  <div style={{ width:32, height:32, borderRadius:'50%', background:'var(--surface2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, flexShrink:0 }}>
                    {a.type==='Stage Change'?'◈':a.type==='Email'?'✉':a.type==='Task'?'✓':a.type==='Deal'?'💰':'●'}
                  </div>
                  <div>
                    <p style={{ fontSize:13 }}>{a.description}</p>
                    <p style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{a.type}{a.created_by ? ` · ${a.created_by}` : ''} · {new Date(a.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {showTaskModal && <TaskModal contactId={id} onClose={() => { setShowTaskModal(false); load(); }} showToast={showToast} userEmail={currentUser?.email} />}
      {showEmailModal && <EmailModal contactId={id} contact={contact} onClose={() => { setShowEmailModal(false); load(); }} showToast={showToast} userEmail={currentUser?.email} />}
      {showTicketModal && <TicketModal contactId={id} onClose={() => { setShowTicketModal(false); load(); }} showToast={showToast} userEmail={currentUser?.email} />}
      {showDealModal && <DealModal contactId={id} onClose={() => { setShowDealModal(false); load(); }} showToast={showToast} userEmail={currentUser?.email} />}
    </div>
  );
}

function TaskRow({ task, onUpdate, showToast }) {
  const isOverdue = task.due_date && task.due_date < today() && task.status !== 'Done';
  return (
    <div className="card" style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px' }}>
      <input type="checkbox" checked={task.status==='Done'} onChange={async () => { await updateTask(task.id, { status:task.status==='Done'?'Pending':'Done' }); showToast(task.status==='Done'?'Task reopened':'Task completed ✓'); onUpdate(); }} style={{ width:16, height:16, cursor:'pointer' }} />
      <div style={{ flex:1 }}>
        <p style={{ fontSize:13, fontWeight:500, textDecoration:task.status==='Done'?'line-through':'none', color:task.status==='Done'?'var(--text3)':'var(--text)' }}>{task.title}</p>
        {task.description && <p style={{ fontSize:12, color:'var(--text3)' }}>{task.description}</p>}
        {task.auto_created && <span style={{ fontSize:10, color:'var(--accent3)' }}>⚡ Auto-created</span>}
      </div>
      <span className={`badge badge-${task.priority.toLowerCase()}`}>{task.priority}</span>
      {task.due_date && <span style={{ fontSize:12, color:isOverdue?'#f87171':'var(--text3)' }}>{isOverdue?'⚠ ':''}{task.due_date}</span>}
      <button className="btn btn-danger btn-sm" onClick={async () => { await deleteTask(task.id); showToast('Task deleted'); onUpdate(); }}>✕</button>
    </div>
  );
}

function TaskModal({ contactId, onClose, showToast, userEmail }) {
  const [form, setForm] = useState({ title:'', description:'', due_date:'', priority:'Medium' });
  const [autoFollowUp, setAutoFollowUp] = useState(false);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const save = async () => {
    if (!form.title) return;
    await createTask({ ...form, contact_id:contactId, status:'Pending' });
    await logActivity(contactId, 'Task', `Task created: ${form.title}`, userEmail);
    if (autoFollowUp && form.due_date) {
      const followDate = new Date(form.due_date); followDate.setDate(followDate.getDate() + 3);
      await createTask({ title:`Follow up: ${form.title}`, description:'Auto-created follow-up', due_date:followDate.toISOString().split('T')[0], priority:'Medium', contact_id:contactId, status:'Pending', auto_created:true });
    }
    showToast(autoFollowUp ? 'Task + follow-up created' : 'Task created'); onClose();
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3>New Task</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="form-group"><label className="form-label">Title *</label><input className="input" value={form.title} onChange={e => set('title',e.target.value)} placeholder="Follow up on proposal…" autoFocus /></div>
        <div className="form-group"><label className="form-label">Description</label><textarea className="textarea" value={form.description} onChange={e => set('description',e.target.value)} /></div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Due Date</label><input type="date" className="input" value={form.due_date} onChange={e => set('due_date',e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Priority</label><select className="select" value={form.priority} onChange={e => set('priority',e.target.value)}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:16, padding:'10px 12px', background:'var(--surface2)', borderRadius:8 }}>
          <input type="checkbox" id="autofu" checked={autoFollowUp} onChange={e => setAutoFollowUp(e.target.checked)} />
          <label htmlFor="autofu" style={{ fontSize:13, cursor:'pointer' }}>⚡ Auto-create follow-up task 3 days after due date</label>
        </div>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Create Task</button></div>
      </div>
    </div>
  );
}

function EmailModal({ contactId, contact, onClose, showToast, userEmail }) {
  const [form, setForm] = useState({ subject:'', body:'' });
  const [template, setTemplate] = useState('');
  const [scheduled, setScheduled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  const TEMPLATES = {
    intro: { subject:`Introducing MurriPay – School Payment Solutions`, body:`Dear ${contact.name} Team,\n\nI hope this message finds you well. I'm reaching out from MurriPay to introduce our payment processing solution designed specifically for Australian schools.\n\nMurriPay offers:\n• Seamless fee collection and reporting\n• Parent-friendly payment portal\n• Real-time transaction tracking\n• Full Australian compliance\n\nWould you be available for a quick 20-minute call this week?\n\nWarm regards,\n[Your Name]\nMurriPay` },
    followup: { subject:`Following Up – MurriPay for ${contact.name}`, body:`Dear ${contact.name} Team,\n\nI wanted to follow up on my previous message. We've helped schools reduce payment admin time by up to 40%.\n\nWould a 15-minute call work this week?\n\nBest,\n[Your Name]\nMurriPay` },
    proposal: { subject:`MurriPay Proposal for ${contact.name}`, body:`Dear ${contact.name} Team,\n\nThank you for your time. Please find our tailored proposal details below.\n\n• Implementation: 2-3 weeks\n• Dedicated onboarding support\n• 30-day free trial available\n\nKind regards,\n[Your Name]\nMurriPay` },
  };

  const applyTemplate = (t) => { setTemplate(t); if (t && TEMPLATES[t]) setForm(TEMPLATES[t]); };

  const send = async () => {
    if (!form.subject || !form.body) return;
    const emailData = { contact_id:contactId, subject:form.subject, body:form.body, status:scheduled?'Scheduled':'Sent', sent_at:scheduled?null:new Date().toISOString(), scheduled_at:scheduled?new Date(scheduleDate).toISOString():null };
    await logEmail(emailData);
    await logActivity(contactId, 'Email', `Email ${scheduled?'scheduled':'sent'}: ${form.subject}`, userEmail);
    showToast(scheduled ? 'Email scheduled' : 'Email logged'); onClose();
  };

  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{ maxWidth:640 }}>
        <div className="modal-header"><h3>Log Email</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="form-group"><label className="form-label">Quick Template</label>
          <select className="select" value={template} onChange={e => applyTemplate(e.target.value)}>
            <option value="">— Select template —</option>
            <option value="intro">Introduction</option>
            <option value="followup">Follow-up</option>
            <option value="proposal">Proposal</option>
          </select>
        </div>
        <div style={{ padding:'8px 12px', background:'var(--surface2)', borderRadius:8, marginBottom:14, fontSize:12, color:'var(--text3)' }}>To: {contact.email || '(no email on file)'}</div>
        <div className="form-group"><label className="form-label">Subject *</label><input className="input" value={form.subject} onChange={e => set('subject',e.target.value)} /></div>
        <div className="form-group"><label className="form-label">Message *</label><textarea className="textarea" value={form.body} onChange={e => set('body',e.target.value)} style={{ minHeight:160 }} /></div>
        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14, padding:'10px 12px', background:'var(--surface2)', borderRadius:8 }}>
          <input type="checkbox" id="sched" checked={scheduled} onChange={e => setScheduled(e.target.checked)} />
          <label htmlFor="sched" style={{ fontSize:13, cursor:'pointer' }}>⏰ Schedule for later</label>
          {scheduled && <input type="datetime-local" className="input" style={{ marginLeft:'auto', width:'auto' }} value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} />}
        </div>
        <p style={{ fontSize:11, color:'var(--text3)', marginBottom:14 }}>* Logs the email in CRM. Copy body to your email client to actually send it.</p>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={send}>{scheduled ? '⏰ Schedule Email' : 'Log Email'}</button>
        </div>
      </div>
    </div>
  );
}

function TicketModal({ contactId, onClose, showToast, userEmail }) {
  const [form, setForm] = useState({ title:'', description:'', priority:'Medium' });
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const save = async () => {
    if (!form.title) return;
    await createTicket({ ...form, contact_id:contactId, status:'Open' });
    await logActivity(contactId, 'Ticket', `Support ticket: ${form.title}`, userEmail);
    showToast('Ticket created'); onClose();
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3>New Support Ticket</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="form-group"><label className="form-label">Title *</label><input className="input" value={form.title} onChange={e => set('title',e.target.value)} autoFocus /></div>
        <div className="form-group"><label className="form-label">Description</label><textarea className="textarea" value={form.description} onChange={e => set('description',e.target.value)} /></div>
        <div className="form-group"><label className="form-label">Priority</label><select className="select" value={form.priority} onChange={e => set('priority',e.target.value)}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select></div>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Create Ticket</button></div>
      </div>
    </div>
  );
}

function DealModal({ contactId, onClose, showToast, userEmail }) {
  const [form, setForm] = useState({ title:'', value:'', stage:'Lead', probability:10, expected_close:'', notes:'' });
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const save = async () => {
    if (!form.title) return;
    await createDeal({ ...form, contact_id:contactId, value:parseFloat(form.value)||0 });
    await logActivity(contactId, 'Deal', `Deal created: ${form.title}`, userEmail);
    showToast('Deal created'); onClose();
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3>New Deal</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="form-group"><label className="form-label">Deal Title *</label><input className="input" value={form.title} onChange={e => set('title',e.target.value)} placeholder="MurriPay Subscription – Year 1" autoFocus /></div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Value (AUD)</label><input type="number" className="input" value={form.value} onChange={e => set('value',e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Stage</label><select className="select" value={form.stage} onChange={e => set('stage',e.target.value)}>{STAGES.map(s => <option key={s}>{s}</option>)}</select></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Probability (%)</label><input type="number" className="input" min="0" max="100" value={form.probability} onChange={e => set('probability',e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Expected Close</label><input type="date" className="input" value={form.expected_close} onChange={e => set('expected_close',e.target.value)} /></div>
        </div>
        <div className="form-group"><label className="form-label">Notes</label><textarea className="textarea" value={form.notes} onChange={e => set('notes',e.target.value)} /></div>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save}>Create Deal</button></div>
      </div>
    </div>
  );
}
