import React, { useState, useContext, useRef } from 'react';
import { bulkUpsertContacts } from '../lib/supabase';
import { ToastContext } from '../App';
import schoolsData from '../data/schools.json';

const CHUNK = 200;

// Column mapping: CSV header variations → our field names
const COLUMN_MAP = {
  name: ['school name', 'name', 'school', 'schoolname'],
  id: ['acara sml id', 'id', 'acara id', 'school id', 'schoolid'],
  suburb: ['suburb', 'city', 'town', 'location'],
  state: ['state', 'state/territory', 'territory'],
  postcode: ['postcode', 'post code', 'zip', 'zipcode'],
  sector: ['school sector', 'sector', 'school type sector', 'type'],
  type: ['school type', 'type', 'school category'],
  year_range: ['year range', 'years', 'year levels', 'grades'],
  email: ['email', 'email address', 'contact email', 'school email'],
  website: ['school url', 'website', 'url', 'web address', 'school website'],
  geolocation: ['geolocation', 'location type', 'geo', 'remoteness'],
  enrolments: ['total enrolments', 'enrolments', 'enrollment', 'students', 'student count'],
  icsea: ['icsea', 'icsea value', 'icsea score'],
};

function mapColumn(header) {
  const h = header.toLowerCase().trim();
  for (const [field, aliases] of Object.entries(COLUMN_MAP)) {
    if (aliases.includes(h)) return field;
  }
  return null;
}

function parseCSV(text) {
  const lines = text.split('\n').filter(l => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map(line => {
    const values = [];
    let current = ''; let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') { inQuotes = !inQuotes; }
      else if (line[i] === ',' && !inQuotes) { values.push(current.trim()); current = ''; }
      else { current += line[i]; }
    }
    values.push(current.trim());
    const row = {};
    headers.forEach((h, i) => { row[h] = values[i] || ''; });
    return row;
  });
  return { headers, rows };
}

export default function ImportPage({ navigate }) {
  const showToast = useContext(ToastContext);
  const fileRef = useRef();

  // Built-in import state
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  // CSV upload state
  const [tab, setTab] = useState('builtin');
  const [csvFile, setCsvFile] = useState(null);
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvRows, setCsvRows] = useState([]);
  const [columnMapping, setColumnMapping] = useState({});
  const [csvParsed, setCsvParsed] = useState(false);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvProgress, setCsvProgress] = useState(0);
  const [csvDone, setCsvDone] = useState(false);
  const [csvError, setCsvError] = useState('');
  const [previewRows, setPreviewRows] = useState([]);
  const [dragOver, setDragOver] = useState(false);

  // ── BUILT-IN IMPORT ──────────────────────────────────────
  const doImport = async () => {
    setImporting(true); setProgress(0); setDone(false); setError('');
    try {
      const records = schoolsData.map(s => ({
        id: s.id, name: s.name, suburb: s.suburb, state: s.state,
        postcode: s.postcode, sector: s.sector, type: s.type,
        year_range: s.year_range, email: s.email, website: s.website,
        geolocation: s.geolocation, enrolments: s.enrolments, icsea: s.icsea,
        pipeline_stage: 'Lead', notes: '', tags: [],
      }));
      const total = records.length;
      for (let i = 0; i < total; i += CHUNK) {
        const chunk = records.slice(i, i + CHUNK);
        const { error: err } = await bulkUpsertContacts(chunk);
        if (err) throw err;
        setProgress(Math.round(((i + chunk.length) / total) * 100));
      }
      setDone(true);
      showToast(`Imported ${total.toLocaleString()} schools successfully!`);
    } catch (err) {
      setError(err.message || 'Import failed');
      showToast('Import failed', 'error');
    }
    setImporting(false);
  };

  // ── CSV UPLOAD ────────────────────────────────────────────
  const handleFile = (file) => {
    if (!file || !file.name.endsWith('.csv')) {
      showToast('Please upload a .csv file', 'error'); return;
    }
    setCsvFile(file);
    setCsvParsed(false); setCsvDone(false); setCsvError(''); setCsvRows([]); setCsvHeaders([]); setPreviewRows([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      const { headers, rows } = parseCSV(e.target.result);
      setCsvHeaders(headers);
      setCsvRows(rows);
      setPreviewRows(rows.slice(0, 5));

      // Auto-map columns
      const autoMap = {};
      headers.forEach(h => {
        const mapped = mapColumn(h);
        if (mapped) autoMap[h] = mapped;
      });
      setColumnMapping(autoMap);
      setCsvParsed(true);
      showToast(`Loaded ${rows.length.toLocaleString()} rows — check column mapping below`);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    handleFile(file);
  };

  const doCSVImport = async () => {
    if (!csvRows.length) return;
    const nameField = Object.entries(columnMapping).find(([,v]) => v === 'name')?.[0];
    if (!nameField) { showToast('Please map at least the School Name column', 'error'); return; }

    setCsvImporting(true); setCsvProgress(0); setCsvDone(false); setCsvError('');
    try {
      const records = csvRows.map((row, idx) => {
        const get = (field) => {
          const csvCol = Object.entries(columnMapping).find(([,v]) => v === field)?.[0];
          return csvCol ? (row[csvCol] || '').trim() : '';
        };
        return {
          id: get('id') || `csv-${Date.now()}-${idx}`,
          name: get('name') || 'Unknown School',
          suburb: get('suburb'),
          state: get('state'),
          postcode: get('postcode'),
          sector: get('sector'),
          type: get('type'),
          year_range: get('year_range'),
          email: get('email'),
          website: get('website'),
          geolocation: get('geolocation'),
          enrolments: parseInt(get('enrolments')) || 0,
          icsea: parseInt(get('icsea')) || 0,
          pipeline_stage: 'Lead',
          notes: '',
          tags: [],
        };
      });

      const total = records.length;
      for (let i = 0; i < total; i += CHUNK) {
        const chunk = records.slice(i, i + CHUNK);
        const { error: err } = await bulkUpsertContacts(chunk);
        if (err) throw err;
        setCsvProgress(Math.round(((i + chunk.length) / total) * 100));
      }
      setCsvDone(true);
      showToast(`Imported ${total.toLocaleString()} records from CSV!`);
    } catch (err) {
      setCsvError(err.message || 'Import failed');
      showToast('CSV import failed', 'error');
    }
    setCsvImporting(false);
  };

  const OUR_FIELDS = ['name','id','suburb','state','postcode','sector','type','year_range','email','website','geolocation','enrolments','icsea'];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Import Schools</h2>
          <p>Load school data into your CRM database</p>
        </div>
      </div>

      <div className="page-body">
        {/* Tabs */}
        <div className="tabs">
          <button className={`tab ${tab === 'builtin' ? 'active' : ''}`} onClick={() => setTab('builtin')}>📦 Built-in Dataset (9,855 schools)</button>
          <button className={`tab ${tab === 'csv' ? 'active' : ''}`} onClick={() => setTab('csv')}>📤 Upload Your Own CSV</button>
        </div>

        {/* ── BUILT-IN TAB ── */}
        {tab === 'builtin' && (
          <div className="card" style={{ maxWidth: 640 }}>
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>📥 Bulk School Import</h3>
            <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 20 }}>
              Import all <strong style={{ color: 'var(--accent)' }}>9,855 schools</strong> across all Australian states. Already imported schools will be safely updated — no duplicates.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 20 }}>
              {[['NSW',3215],['VIC',2343],['QLD',1833],['WA',1143],['SA',716],['TAS',265],['NT',198],['ACT',142]].map(([s,n]) => (
                <div key={s} style={{ background: 'var(--surface2)', borderRadius: 8, padding: '10px 12px', textAlign: 'center' }}>
                  <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: 18, color: 'var(--accent)' }}>{n.toLocaleString()}</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>{s}</div>
                </div>
              ))}
            </div>

            {importing && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, color: 'var(--text2)' }}>
                  <span>Importing schools…</span><span>{progress}%</span>
                </div>
                <div className="progress-bar"><div className="progress-fill" style={{ width: `${progress}%`, background: 'var(--accent)' }} /></div>
              </div>
            )}

            {done && (
              <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 10, padding: '14px 18px', marginBottom: 20 }}>
                <p style={{ color: '#34d399', fontWeight: 600 }}>✓ Import complete!</p>
                <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>9,855 schools loaded — all set to "Lead" stage.</p>
              </div>
            )}

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '14px 18px', marginBottom: 20 }}>
                <p style={{ color: '#f87171', fontWeight: 600 }}>⚠ Error</p>
                <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{error}</p>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-primary" onClick={doImport} disabled={importing}>
                {importing ? `Importing… ${progress}%` : done ? '↺ Re-Import (safe)' : '⬆ Import All 9,855 Schools'}
              </button>
              {done && <button className="btn btn-ghost" onClick={() => navigate('contacts')}>View Schools →</button>}
            </div>
          </div>
        )}

        {/* ── CSV UPLOAD TAB ── */}
        {tab === 'csv' && (
          <div style={{ maxWidth: 720 }}>

            {/* Drop zone */}
            {!csvParsed && (
              <div
                className="card"
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                style={{
                  border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
                  background: dragOver ? 'rgba(245,158,11,0.05)' : 'var(--surface)',
                  textAlign: 'center',
                  padding: '48px 24px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onClick={() => fileRef.current.click()}
              >
                <div style={{ fontSize: 40, marginBottom: 12 }}>📤</div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>Drop your CSV file here</h3>
                <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 20 }}>or click to browse your computer</p>
                <button className="btn btn-primary" onClick={e => { e.stopPropagation(); fileRef.current.click(); }}>Browse File</button>
                <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => handleFile(e.target.files[0])} />

                <div style={{ marginTop: 24, padding: '12px 16px', background: 'var(--surface2)', borderRadius: 8, textAlign: 'left' }}>
                  <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}><strong>Your CSV should have columns like:</strong></p>
                  <p style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'monospace' }}>School Name, Email, Suburb, State, Postcode, Sector, Enrolments…</p>
                  <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>Column names will be auto-detected. You can adjust the mapping below.</p>
                </div>
              </div>
            )}

            {/* Parsed — show mapping */}
            {csvParsed && (
              <>
                {/* File info */}
                <div className="card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 14 }}>📄 {csvFile?.name}</p>
                    <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{csvRows.length.toLocaleString()} rows · {csvHeaders.length} columns detected</p>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => { setCsvParsed(false); setCsvFile(null); setCsvDone(false); }}>Change File</button>
                </div>

                {/* Column mapping */}
                <div className="card" style={{ marginBottom: 16 }}>
                  <h3 style={{ fontSize: 14, marginBottom: 6 }}>Column Mapping</h3>
                  <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Match your CSV columns to CRM fields. Auto-detected ones are already filled in.</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {csvHeaders.map(h => (
                      <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface2)', padding: '8px 12px', borderRadius: 8 }}>
                        <span style={{ fontSize: 12, color: 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={h}>{h}</span>
                        <span style={{ fontSize: 12, color: 'var(--text3)' }}>→</span>
                        <select
                          className="select"
                          style={{ width: 150, padding: '4px 8px', fontSize: 12 }}
                          value={columnMapping[h] || ''}
                          onChange={e => setColumnMapping(m => ({ ...m, [h]: e.target.value || undefined }))}
                        >
                          <option value="">— Skip —</option>
                          {OUR_FIELDS.map(f => <option key={f} value={f}>{f}</option>)}
                        </select>
                        {columnMapping[h] && <span style={{ fontSize: 11, color: '#10b981' }}>✓</span>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Preview */}
                <div className="card" style={{ marginBottom: 16, padding: 0 }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                    <h3 style={{ fontSize: 14 }}>Preview (first 5 rows)</h3>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          {csvHeaders.map(h => (
                            <th key={h} style={{ whiteSpace: 'nowrap' }}>
                              {h}
                              {columnMapping[h] && <span style={{ color: 'var(--accent)', fontSize: 10, marginLeft: 4 }}>→ {columnMapping[h]}</span>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, i) => (
                          <tr key={i}>
                            {csvHeaders.map(h => (
                              <td key={h} style={{ fontSize: 12, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row[h] || '—'}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Progress */}
                {csvImporting && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, color: 'var(--text2)' }}>
                      <span>Importing from CSV…</span><span>{csvProgress}%</span>
                    </div>
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${csvProgress}%`, background: 'var(--accent)' }} /></div>
                  </div>
                )}

                {csvDone && (
                  <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 10, padding: '14px 18px', marginBottom: 16 }}>
                    <p style={{ color: '#34d399', fontWeight: 600 }}>✓ CSV Import complete!</p>
                    <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{csvRows.length.toLocaleString()} records imported successfully.</p>
                  </div>
                )}

                {csvError && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '14px 18px', marginBottom: 16 }}>
                    <p style={{ color: '#f87171', fontWeight: 600 }}>⚠ Error: {csvError}</p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-primary" onClick={doCSVImport} disabled={csvImporting}>
                    {csvImporting ? `Importing… ${csvProgress}%` : csvDone ? '↺ Re-Import CSV' : `⬆ Import ${csvRows.length.toLocaleString()} Records`}
                  </button>
                  {csvDone && <button className="btn btn-ghost" onClick={() => navigate('contacts')}>View Schools →</button>}
                </div>
              </>
            )}

            {/* Instructions */}
            {!csvParsed && (
              <div className="card" style={{ marginTop: 16 }}>
                <h3 style={{ fontSize: 14, marginBottom: 12 }}>📋 CSV Format Guide</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--text2)' }}>
                  <p>Your CSV file can have any column names — the importer will try to auto-detect them. Supported fields:</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 4 }}>
                    {[
                      ['School Name *', 'Required — the school name'],
                      ['Email', 'Contact email address'],
                      ['Suburb', 'Suburb or city'],
                      ['State', 'e.g. VIC, NSW, QLD'],
                      ['Postcode', '4-digit postcode'],
                      ['Sector', 'Government, Catholic, Independent'],
                      ['School Type', 'Primary, Secondary, Combined'],
                      ['Year Range', 'e.g. K-12, 7-12'],
                      ['Website', 'School website URL'],
                      ['Enrolments', 'Total student count'],
                      ['ICSEA', 'ICSEA score number'],
                      ['Geolocation', 'Metropolitan, Regional etc'],
                    ].map(([field, desc]) => (
                      <div key={field} style={{ background: 'var(--surface2)', padding: '8px 12px', borderRadius: 8 }}>
                        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{field}</p>
                        <p style={{ fontSize: 11, color: 'var(--text3)' }}>{desc}</p>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>* Only School Name is required. All other fields are optional.</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
