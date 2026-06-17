import React, { useEffect, useState, useCallback, useContext } from 'react';
import { getContacts, updateContact, logActivity } from '../lib/supabase';
import { ToastContext } from '../App';
import * as XLSX from 'xlsx';
import { format } from 'date-fns';

const STAGES = ['Lead','Contacted','Proposal','Won','Lost'];
const STATES = ['ACT','NSW','NT','QLD','SA','TAS','VIC','WA'];
const SECTORS = ['Catholic','Government','Independent'];
const PAGE_SIZE = 50;

export default function Contacts({ navigate }) {
  const showToast = useContext(ToastContext);
  const [contacts, setContacts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterSector, setFilterSector] = useState('');
  const [filterStage, setFilterStage] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [editStage, setEditStage] = useState(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, count } = await getContacts({ search, state:filterState, sector:filterSector, stage:filterStage, tag:filterTag, page, pageSize:PAGE_SIZE });
    setContacts(data || []); setTotal(count || 0);
    setLoading(false);
  }, [search, filterState, filterSector, filterStage, filterTag, page]);

  useEffect(() => { setPage(1); }, [search, filterState, filterSector, filterStage, filterTag]);
  useEffect(() => { load(); }, [load]);

  const handleStageChange = async (contactId, newStage, contactName) => {
    await updateContact(contactId, { pipeline_stage: newStage });
    await logActivity(contactId, 'Stage Change', `Pipeline stage changed to ${newStage}`);
    showToast(`${contactName} → ${newStage}`);
    load(); setEditStage(null);
  };

  const exportCSV = async () => {
    setExporting(true);
    const { data } = await getContacts({ search, state:filterState, sector:filterSector, stage:filterStage, page:1, pageSize:10000 });
    const rows = (data || []).map(c => ({
      'School Name': c.name, Suburb: c.suburb, State: c.state, Postcode: c.postcode,
      Sector: c.sector, Type: c.type, 'Year Range': c.year_range, Email: c.email,
      Website: c.website, Enrolments: c.enrolments, ICSEA: c.icsea,
      'Pipeline Stage': c.pipeline_stage, Tags: (c.tags || []).join(', '),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Schools');
    XLSX.writeFile(wb, `MurriPay_Schools_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    showToast(`Exported ${rows.length} schools`);
    setExporting(false);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div>
      <div className="page-header">
        <div><h2>Schools & Contacts</h2><p>{total.toLocaleString()} schools</p></div>
        <button className="btn btn-ghost btn-sm" onClick={exportCSV} disabled={exporting}>
          {exporting ? 'Exporting…' : '⬇ Export Excel'}
        </button>
      </div>
      <div className="page-body">
        <div className="filters-bar">
          <input className="input search-input" placeholder="Search schools, suburbs, emails…" value={search} onChange={e => setSearch(e.target.value)} />
          <select className="select" value={filterState} onChange={e => setFilterState(e.target.value)}>
            <option value="">All States</option>
            {STATES.map(s => <option key={s}>{s}</option>)}
          </select>
          <select className="select" value={filterSector} onChange={e => setFilterSector(e.target.value)}>
            <option value="">All Sectors</option>
            {SECTORS.map(s => <option key={s}>{s}</option>)}
          </select>
          <select className="select" value={filterStage} onChange={e => setFilterStage(e.target.value)}>
            <option value="">All Stages</option>
            {STAGES.map(s => <option key={s}>{s}</option>)}
          </select>
          <input className="input" placeholder="Filter by tag…" value={filterTag} onChange={e => setFilterTag(e.target.value)} style={{ maxWidth:140 }} />
          <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setFilterState(''); setFilterSector(''); setFilterStage(''); setFilterTag(''); }}>Clear</button>
        </div>

        {loading ? <div className="loading"><div className="spinner" /> Loading schools…</div>
        : contacts.length === 0 ? (
          <div className="empty-state">
            <h3>No schools found</h3>
            <button className="btn btn-primary" style={{ marginTop:16 }} onClick={() => navigate('import')}>Import Schools</button>
          </div>
        ) : (
          <>
            <div className="card" style={{ padding:0 }}>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>School</th><th>State</th><th>Sector</th><th>Email</th><th>Enrolments</th><th>Tags</th><th>Stage</th><th></th></tr></thead>
                  <tbody>
                    {contacts.map(c => (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight:500 }}>{c.name}</div>
                          <div style={{ fontSize:11, color:'var(--text3)' }}>{c.suburb}, {c.postcode}</div>
                          {c.is_duplicate && <span style={{ fontSize:10, color:'#f87171' }}>⚠ Possible duplicate</span>}
                        </td>
                        <td><span style={{ fontSize:12 }}>{c.state}</span></td>
                        <td><span style={{ fontSize:12 }}>{c.sector}</span></td>
                        <td>{c.email ? <a href={`mailto:${c.email}`} style={{ color:'var(--accent3)', fontSize:12 }} onClick={e => e.stopPropagation()}>{c.email.length > 25 ? c.email.slice(0,25)+'…' : c.email}</a> : <span style={{ color:'var(--text3)', fontSize:12 }}>—</span>}</td>
                        <td style={{ fontSize:12 }}>{c.enrolments || '—'}</td>
                        <td>
                          <div style={{ display:'flex', gap:3, flexWrap:'wrap', maxWidth:120 }}>
                            {(c.tags || []).slice(0,2).map(t => <span key={t} className="tag" style={{ fontSize:10 }}>{t}</span>)}
                            {(c.tags || []).length > 2 && <span style={{ fontSize:10, color:'var(--text3)' }}>+{c.tags.length - 2}</span>}
                          </div>
                        </td>
                        <td>
                          {editStage?.id === c.id ? (
                            <select className="select" style={{ width:120, padding:'4px 8px', fontSize:12 }} value={editStage.stage} autoFocus onChange={e => handleStageChange(c.id, e.target.value, c.name)} onBlur={() => setEditStage(null)}>
                              {STAGES.map(s => <option key={s}>{s}</option>)}
                            </select>
                          ) : (
                            <span className={`badge badge-${(c.pipeline_stage||'lead').toLowerCase()}`} style={{ cursor:'pointer' }} onClick={() => setEditStage({ id:c.id, stage:c.pipeline_stage||'Lead' })} title="Click to change">{c.pipeline_stage||'Lead'}</span>
                          )}
                        </td>
                        <td><button className="btn btn-ghost btn-sm" onClick={() => navigate('contact_detail', c.id)}>View</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="pagination">
              <span>{((page-1)*PAGE_SIZE)+1}–{Math.min(page*PAGE_SIZE, total)} of {total.toLocaleString()}</span>
              <button className="btn btn-ghost btn-sm" disabled={page===1} onClick={() => setPage(p => p-1)}>← Prev</button>
              <span>Page {page} of {totalPages}</span>
              <button className="btn btn-ghost btn-sm" disabled={page===totalPages} onClick={() => setPage(p => p+1)}>Next →</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
