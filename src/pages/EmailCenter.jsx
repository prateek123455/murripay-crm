import React, { useEffect, useState, useContext } from 'react';
import { getAllEmails, getScheduledEmails, supabase } from '../lib/supabase';
import { ToastContext } from '../App';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';

const TEMPLATES = {
  intro: { label:'Introduction', subject:'Introducing MurriPay – School Payment Solutions', body:`Dear [School Name] Team,\n\nI hope this message finds you well. My name is [Your Name] from MurriPay, and I'm reaching out to introduce our payment processing solution designed specifically for Australian schools.\n\nMurriPay offers:\n• Seamless fee collection and reporting\n• Parent-friendly payment portal\n• Real-time transaction tracking\n• Full compliance with Australian education requirements\n\nI'd love to arrange a quick 20-minute call. Would you be available this week or next?\n\nWarm regards,\n[Your Name]\nMurriPay` },
  followup: { label:'Follow-up', subject:'Following Up – MurriPay for Your School', body:`Dear [School Name] Team,\n\nI wanted to follow up on my previous message regarding MurriPay's school payment solutions.\n\nWe've helped schools reduce payment administration time by up to 40%. Would a 15-minute call this week work for you?\n\nBest,\n[Your Name]\nMurriPay` },
  proposal: { label:'Proposal', subject:'MurriPay Proposal – Tailored for Your School', body:`Dear [School Name] Team,\n\nThank you for your time and interest in MurriPay. As discussed, here are our key highlights:\n\n• Customised pricing based on your enrolment numbers\n• Implementation: 2-3 weeks\n• Dedicated onboarding support\n• 30-day free trial available\n\nPlease reach out with any questions.\n\nKind regards,\n[Your Name]\nMurriPay` },
  event: { label:'Event / Webinar', subject:'Invitation: MurriPay School Finance Webinar', body:`Dear [School Name] Team,\n\nYou're invited to our upcoming free webinar: "Modernising School Payment Systems in 2025"\n\n📅 Date: [Date]\n⏰ Time: [Time] AEST\n📍 Platform: Zoom\n\nTopics: Digital payment trends, live MurriPay demo, Q&A\n\nRegister here: [Link]\n\nBest regards,\n[Your Name]\nMurriPay` },
};

export default function EmailCenter({ navigate }) {
  const showToast = useContext(ToastContext);
  const [emails, setEmails] = useState([]);
  const [scheduled, setScheduled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('compose');
  const [template, setTemplate] = useState('intro');
  const [subject, setSubject] = useState(TEMPLATES.intro.subject);
  const [body, setBody] = useState(TEMPLATES.intro.body);
  const [targetState, setTargetState] = useState('');
  const [targetSector, setTargetSector] = useState('');
  const [targetStage, setTargetStage] = useState('Lead');
  const [targetCount, setTargetCount] = useState(0);
  const [useSchedule, setUseSchedule] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => { loadEmails(); }, []);
  useEffect(() => { if (template) { setSubject(TEMPLATES[template].subject); setBody(TEMPLATES[template].body); } }, [template]);
  useEffect(() => { countTargets(); }, [targetState, targetSector, targetStage]);

  const loadEmails = async () => {
    setLoading(true);
    const [{ data:e }, { data:s }] = await Promise.all([getAllEmails(), getScheduledEmails()]);
    setEmails(e || []); setScheduled(s || []);
    setLoading(false);
  };

  const countTargets = async () => {
    let query = supabase.from('contacts').select('*', { count:'exact', head:true });
    if (targetState) query = query.eq('state', targetState);
    if (targetSector) query = query.eq('sector', targetSector);
    if (targetStage) query = query.eq('pipeline_stage', targetStage);
    query = query.neq('email','');
    const { count } = await query;
    setTargetCount(count || 0);
  };

  const bulkLog = async () => {
    if (!subject || !body) { showToast('Please fill subject and message', 'error'); return; }
    if (!window.confirm(`Log ${targetCount} emails in the CRM?`)) return;
    setSending(true);
    let query = supabase.from('contacts').select('id,name,email');
    if (targetState) query = query.eq('state', targetState);
    if (targetSector) query = query.eq('sector', targetSector);
    if (targetStage) query = query.eq('pipeline_stage', targetStage);
    query = query.neq('email','').limit(500);
    const { data } = await query;
    if (!data?.length) { showToast('No contacts found', 'error'); setSending(false); return; }

    const entries = data.map(c => ({
      contact_id: c.id,
      subject: subject.replace(/\[School Name\]/g, c.name),
      body: body.replace(/\[School Name\]/g, c.name),
      status: useSchedule && scheduleDate ? 'Scheduled' : 'Sent',
      sent_at: useSchedule && scheduleDate ? null : new Date().toISOString(),
      scheduled_at: useSchedule && scheduleDate ? new Date(scheduleDate).toISOString() : null,
    }));

    for (let i = 0; i < entries.length; i += 50) {
      await supabase.from('emails').insert(entries.slice(i, i+50));
    }
    showToast(`${useSchedule ? 'Scheduled' : 'Logged'} ${entries.length} emails`);
    setSending(false); loadEmails(); setTab('log');
  };

  const exportLog = () => {
    const rows = emails.map(e => ({ Subject:e.subject, School:e.contacts?.name||'', State:e.contacts?.state||'', Email:e.contacts?.email||'', Sent:e.sent_at?format(new Date(e.sent_at),'dd/MM/yyyy HH:mm'):'—', Status:e.status }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Email Log');
    XLSX.writeFile(wb, `MurriPay_EmailLog_${format(new Date(),'yyyy-MM-dd')}.xlsx`);
  };

  return (
    <div>
      <div className="page-header">
        <div><h2>Email Centre</h2><p>Compose campaigns and track email history</p></div>
      </div>
      <div className="page-body">
        <div className="tabs">
          <button className={`tab ${tab==='compose'?'active':''}`} onClick={() => setTab('compose')}>Compose</button>
          <button className={`tab ${tab==='log'?'active':''}`} onClick={() => { setTab('log'); loadEmails(); }}>Email Log ({emails.length})</button>
          <button className={`tab ${tab==='scheduled'?'active':''}`} onClick={() => { setTab('scheduled'); loadEmails(); }}>Scheduled ({scheduled.length})</button>
        </div>

        {tab === 'compose' && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div>
              <div className="card" style={{ marginBottom:14 }}>
                <h3 style={{ fontSize:14, marginBottom:14 }}>Target Audience</h3>
                <div className="form-group"><label className="form-label">State</label>
                  <select className="select" value={targetState} onChange={e => setTargetState(e.target.value)}>
                    <option value="">All States</option>
                    {['ACT','NSW','NT','QLD','SA','TAS','VIC','WA'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Sector</label>
                  <select className="select" value={targetSector} onChange={e => setTargetSector(e.target.value)}>
                    <option value="">All Sectors</option>
                    {['Catholic','Government','Independent'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Pipeline Stage</label>
                  <select className="select" value={targetStage} onChange={e => setTargetStage(e.target.value)}>
                    <option value="">All Stages</option>
                    {['Lead','Contacted','Proposal','Won','Lost'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div style={{ background:'var(--surface2)', borderRadius:8, padding:'10px 14px', fontSize:13 }}>
                  📧 <strong style={{ color:'var(--accent)' }}>{targetCount.toLocaleString()}</strong> schools will receive this email
                </div>
              </div>
              <div className="card">
                <h3 style={{ fontSize:14, marginBottom:14 }}>Template</h3>
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  {Object.entries(TEMPLATES).map(([k,v]) => (
                    <button key={k} className={`btn ${template===k?'btn-primary':'btn-ghost'}`} style={{ justifyContent:'flex-start', fontSize:13 }} onClick={() => setTemplate(k)}>{v.label}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="card">
              <h3 style={{ fontSize:14, marginBottom:14 }}>Email Content</h3>
              <div className="form-group"><label className="form-label">Subject</label><input className="input" value={subject} onChange={e => setSubject(e.target.value)} /></div>
              <div className="form-group"><label className="form-label">Message</label><textarea className="textarea" value={body} onChange={e => setBody(e.target.value)} style={{ minHeight:260 }} /></div>
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14, padding:'10px 12px', background:'var(--surface2)', borderRadius:8 }}>
                <input type="checkbox" id="schedBulk" checked={useSchedule} onChange={e => setUseSchedule(e.target.checked)} />
                <label htmlFor="schedBulk" style={{ fontSize:13, cursor:'pointer' }}>⏰ Schedule for later</label>
                {useSchedule && <input type="datetime-local" className="input" style={{ marginLeft:'auto', maxWidth:200 }} value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} />}
              </div>
              <p style={{ fontSize:11, color:'var(--text3)', marginBottom:12 }}>Use <code style={{ background:'var(--surface2)', padding:'1px 4px', borderRadius:4 }}>[School Name]</code> — auto-replaced per school.</p>
              <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
                <button className="btn btn-ghost" onClick={() => setPreviewing(p=>!p)}>{previewing?'Edit':'Preview'}</button>
                <button className="btn btn-primary" onClick={bulkLog} disabled={targetCount===0||sending}>{sending?'Logging…': useSchedule?`Schedule ${targetCount} Emails`:`Log ${targetCount} Emails`}</button>
              </div>
              {previewing && (
                <div style={{ marginTop:16, background:'var(--surface2)', borderRadius:8, padding:16 }}>
                  <p style={{ fontWeight:600, marginBottom:8 }}>{subject.replace('[School Name]','Sample School')}</p>
                  <p style={{ fontSize:13, whiteSpace:'pre-wrap', color:'var(--text2)' }}>{body.replace(/\[School Name\]/g,'Sample School')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'log' && (
          loading ? <div className="loading"><div className="spinner" /></div> : (
            emails.length === 0 ? <div className="empty-state"><h3>No emails logged yet</h3></div> : (
              <>
                <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:12 }}>
                  <button className="btn btn-ghost btn-sm" onClick={exportLog}>⬇ Export Excel</button>
                </div>
                <div className="card" style={{ padding:0 }}>
                  <table>
                    <thead><tr><th>Subject</th><th>School</th><th>State</th><th>Status</th><th>Sent</th></tr></thead>
                    <tbody>
                      {emails.map(e => (
                        <tr key={e.id}>
                          <td style={{ fontWeight:500 }}>{e.subject}</td>
                          <td><button className="btn btn-ghost btn-sm" style={{ fontSize:12 }} onClick={() => navigate('contact_detail', e.contact_id)}>{e.contacts?.name||'—'}</button></td>
                          <td style={{ fontSize:12 }}>{e.contacts?.state||'—'}</td>
                          <td><span className={`badge badge-${e.status==='Sent'?'done':'pending'}`}>{e.status}</span></td>
                          <td style={{ fontSize:12, color:'var(--text3)' }}>{e.sent_at ? format(new Date(e.sent_at),'dd/MM/yy HH:mm') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )
        )}

        {tab === 'scheduled' && (
          scheduled.length === 0 ? <div className="empty-state"><h3>No scheduled emails</h3></div> : (
            <div className="card" style={{ padding:0 }}>
              <table>
                <thead><tr><th>Subject</th><th>School</th><th>Scheduled For</th></tr></thead>
                <tbody>
                  {scheduled.map(e => (
                    <tr key={e.id}>
                      <td style={{ fontWeight:500 }}>{e.subject}</td>
                      <td style={{ fontSize:12 }}>{e.contacts?.name||'—'}</td>
                      <td style={{ fontSize:12, color:'var(--accent)' }}>{e.scheduled_at ? format(new Date(e.scheduled_at),'dd/MM/yyyy HH:mm') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
}
