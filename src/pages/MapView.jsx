import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const STATE_COORDS = {
  NSW: { lat: -33.8688, lng: 151.2093, label: 'Sydney', x: 82, y: 62 },
  VIC: { lat: -37.8136, lng: 144.9631, label: 'Melbourne', x: 74, y: 75 },
  QLD: { lat: -27.4698, lng: 153.0251, label: 'Brisbane', x: 83, y: 45 },
  SA:  { lat: -34.9285, lng: 138.6007, label: 'Adelaide', x: 62, y: 68 },
  WA:  { lat: -31.9505, lng: 115.8605, label: 'Perth', x: 22, y: 62 },
  TAS: { lat: -42.8821, lng: 147.3272, label: 'Hobart', x: 76, y: 88 },
  NT:  { lat: -12.4634, lng: 130.8456, label: 'Darwin', x: 48, y: 20 },
  ACT: { lat: -35.2809, lng: 149.1300, label: 'Canberra', x: 79, y: 70 },
};

const STAGE_COLORS = { Lead:'#64748b', Contacted:'#3b82f6', Proposal:'#f59e0b', Won:'#10b981', Lost:'#ef4444' };

export default function MapView({ navigate }) {
  const [stateCounts, setStateCounts] = useState({});
  const [stageCounts, setStageCounts] = useState({});
  const [selectedState, setSelectedState] = useState(null);
  const [stateSchools, setStateSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStage, setFilterStage] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from('contacts').select('state, pipeline_stage, sector');
    const counts = {}; const stages = {};
    data?.forEach(c => {
      counts[c.state] = (counts[c.state] || 0) + 1;
      if (!stages[c.state]) stages[c.state] = {};
      stages[c.state][c.pipeline_stage] = (stages[c.state][c.pipeline_stage] || 0) + 1;
    });
    setStateCounts(counts);
    setStageCounts(stages);
    setLoading(false);
  };

  const handleStateClick = async (state) => {
    setSelectedState(state);
    let query = supabase.from('contacts').select('id, name, suburb, pipeline_stage, email, enrolments').eq('state', state).order('name').limit(20);
    if (filterStage) query = query.eq('pipeline_stage', filterStage);
    const { data } = await query;
    setStateSchools(data || []);
  };

  const maxCount = Math.max(...Object.values(stateCounts), 1);

  if (loading) return <div className="loading"><div className="spinner" /> Loading map…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Map View</h2>
          <p>Australian schools by state</p>
        </div>
        <select className="select" style={{ width:160 }} value={filterStage} onChange={e => { setFilterStage(e.target.value); setSelectedState(null); }}>
          <option value="">All Stages</option>
          {['Lead','Contacted','Proposal','Won','Lost'].map(s => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="page-body">
        <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:16 }}>
          {/* Australia SVG Map */}
          <div className="card" style={{ padding:0, overflow:'hidden' }}>
            <div style={{ position:'relative', width:'100%', paddingBottom:'60%', background:'var(--surface2)' }}>
              {/* Simple Australia outline using SVG */}
              <svg viewBox="0 0 100 100" style={{ position:'absolute', inset:0, width:'100%', height:'100%' }} xmlns="http://www.w3.org/2000/svg">
                {/* Australia rough outline */}
                <path d="M20,30 Q25,20 35,18 Q50,15 60,18 Q75,20 85,28 Q90,35 88,45 Q86,55 83,60 Q85,65 84,70 Q82,75 78,80 Q74,86 70,88 Q65,90 60,87 Q55,84 52,82 Q48,80 44,82 Q40,85 36,82 Q30,78 28,72 Q24,65 22,58 Q18,50 20,30 Z" fill="none" stroke="var(--border)" strokeWidth="0.5" />
                {/* NT top */}
                <path d="M35,18 Q48,14 60,18 L58,45 L40,45 Z" fill="rgba(30,45,71,0.3)" stroke="var(--border)" strokeWidth="0.3" />
                {/* WA */}
                <path d="M20,30 Q25,20 35,18 L40,45 L22,58 Q18,50 20,30 Z" fill="rgba(30,45,71,0.3)" stroke="var(--border)" strokeWidth="0.3" />

                {/* State bubbles */}
                {Object.entries(STATE_COORDS).map(([state, pos]) => {
                  const count = stateCounts[state] || 0;
                  const size = 3 + (count / maxCount) * 5;
                  const isSelected = selectedState === state;
                  return (
                    <g key={state} onClick={() => handleStateClick(state)} style={{ cursor:'pointer' }}>
                      <circle
                        cx={pos.x} cy={pos.y} r={size + 1}
                        fill={isSelected ? 'var(--accent)' : 'rgba(245,158,11,0.15)'}
                        stroke={isSelected ? 'var(--accent)' : 'rgba(245,158,11,0.4)'}
                        strokeWidth="0.5"
                        opacity={0.9}
                      />
                      <text x={pos.x} y={pos.y + 0.4} textAnchor="middle" dominantBaseline="middle" fontSize="2" fill={isSelected ? '#000' : 'var(--accent)'} fontWeight="700">{state}</text>
                      <text x={pos.x} y={pos.y + 3.2} textAnchor="middle" fontSize="1.8" fill="var(--text3)">{count.toLocaleString()}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <div style={{ padding:'12px 16px', borderTop:'1px solid var(--border)', display:'flex', gap:16, flexWrap:'wrap' }}>
              {Object.entries(stateCounts).sort((a,b) => b[1]-a[1]).map(([state, count]) => (
                <button key={state} className={`btn btn-sm ${selectedState === state ? 'btn-primary' : 'btn-ghost'}`} onClick={() => handleStateClick(state)}>
                  {state} <span style={{ opacity:0.7 }}>{count.toLocaleString()}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right panel */}
          <div>
            {/* Summary cards */}
            <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:16 }}>
              {Object.entries(stateCounts).sort((a,b) => b[1]-a[1]).map(([state, count]) => (
                <div key={state} className="card" style={{ padding:'12px 16px', cursor:'pointer', borderColor: selectedState === state ? 'var(--accent)' : undefined }} onClick={() => handleStateClick(state)}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <div>
                      <p style={{ fontWeight:600, fontSize:13 }}>{STATE_COORDS[state]?.label || state} ({state})</p>
                      <p style={{ fontSize:11, color:'var(--text3)' }}>{count.toLocaleString()} schools</p>
                    </div>
                    <div style={{ fontFamily:'Syne', fontSize:20, fontWeight:700, color:'var(--accent)' }}>{count.toLocaleString()}</div>
                  </div>
                  <div style={{ marginTop:8 }}>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width:`${(count/maxCount)*100}%`, background:'var(--accent)' }} />
                    </div>
                  </div>
                  {stageCounts[state] && (
                    <div style={{ display:'flex', gap:4, marginTop:8, flexWrap:'wrap' }}>
                      {Object.entries(stageCounts[state]).map(([stage, n]) => (
                        <span key={stage} style={{ fontSize:10, padding:'1px 6px', borderRadius:999, background: STAGE_COLORS[stage] + '22', color: STAGE_COLORS[stage] }}>{stage}: {n}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected state schools */}
        {selectedState && (
          <div className="card" style={{ marginTop:16, padding:0 }}>
            <div style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <h3 style={{ fontSize:14 }}>Schools in {selectedState} {filterStage ? `— ${filterStage}` : ''} (showing first 20)</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('contacts')}>View All →</button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>School</th><th>Suburb</th><th>Stage</th><th>Enrolments</th><th></th></tr></thead>
                <tbody>
                  {stateSchools.map(s => (
                    <tr key={s.id}>
                      <td style={{ fontWeight:500 }}>{s.name}</td>
                      <td style={{ fontSize:12, color:'var(--text3)' }}>{s.suburb}</td>
                      <td><span className={`badge badge-${(s.pipeline_stage||'lead').toLowerCase()}`}>{s.pipeline_stage}</span></td>
                      <td style={{ fontSize:12 }}>{s.enrolments || '—'}</td>
                      <td><button className="btn btn-ghost btn-sm" onClick={() => navigate('contact_detail', s.id)}>View</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
