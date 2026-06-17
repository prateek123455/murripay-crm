import React, { useEffect, useState, useContext } from 'react';
import { getDeals, updateDeal, deleteDeal } from '../lib/supabase';
import { ToastContext } from '../App';

const STAGES = ['Lead', 'Contacted', 'Proposal', 'Won', 'Lost'];
const STAGE_ICONS = { Lead: '◯', Contacted: '◈', Proposal: '◉', Won: '✓', Lost: '✕' };
const STAGE_ACCENT = { Lead: '#64748b', Contacted: '#3b82f6', Proposal: '#f59e0b', Won: '#10b981', Lost: '#ef4444' };

export default function Pipeline({ navigate }) {
  const showToast = useContext(ToastContext);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await getDeals();
    setDeals(data || []);
    setLoading(false);
  };

  const moveStage = async (deal, newStage) => {
    await updateDeal(deal.id, { stage: newStage });
    showToast(`"${deal.title}" moved to ${newStage}`);
    load();
  };

  const removeDeal = async (id) => {
    if (!window.confirm('Delete this deal?')) return;
    await deleteDeal(id);
    showToast('Deal deleted');
    load();
  };

  const byStage = (stage) => deals.filter(d => d.stage === stage);
  const stageValue = (stage) => byStage(stage).reduce((s, d) => s + (d.value || 0), 0);
  const totalPipeline = deals.filter(d => !['Won','Lost'].includes(d.stage)).reduce((s, d) => s + (d.value || 0), 0);

  if (loading) return <div className="loading"><div className="spinner" /> Loading pipeline…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Sales Pipeline</h2>
          <p>{deals.length} deals · ${totalPipeline.toLocaleString()} AUD in pipeline</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 16px', fontSize: 12 }}>
            Won: <strong style={{ color: '#10b981' }}>{byStage('Won').length}</strong> · Lost: <strong style={{ color: '#ef4444' }}>{byStage('Lost').length}</strong>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('contacts')}>Add Deal via Contact →</button>
        </div>
      </div>

      <div className="page-body">
        {deals.length === 0 ? (
          <div className="empty-state">
            <h3>No deals yet</h3>
            <p>Open a school contact and click "+ Deal" to add your first deal</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate('contacts')}>Browse Schools</button>
          </div>
        ) : (
          <div className="pipeline-board">
            {STAGES.map(stage => (
              <div key={stage} className="pipeline-col">
                <div className="pipeline-col-header">
                  <div>
                    <h4 style={{ color: STAGE_ACCENT[stage] }}>{STAGE_ICONS[stage]} {stage}</h4>
                    <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>${stageValue(stage).toLocaleString()}</p>
                  </div>
                  <span className="pipeline-col-count">{byStage(stage).length}</span>
                </div>
                <div className="pipeline-cards">
                  {byStage(stage).map(deal => (
                    <DealCard key={deal.id} deal={deal} stages={STAGES} onMove={moveStage} onDelete={removeDeal} navigate={navigate} />
                  ))}
                  {byStage(stage).length === 0 && (
                    <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '20px 0' }}>No deals</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DealCard({ deal, stages, onMove, onDelete, navigate }) {
  const [open, setOpen] = useState(false);
  const isOverdue = deal.expected_close && deal.expected_close < new Date().toISOString().split('T')[0] && !['Won','Lost'].includes(deal.stage);

  return (
    <div className="pipeline-card" onClick={() => setOpen(o => !o)}>
      <h5>{deal.title}</h5>
      <p style={{ marginBottom: 6 }}>{deal.contacts?.name}</p>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        {deal.value > 0 && <span style={{ fontSize: 11, color: '#10b981', fontWeight: 600 }}>${deal.value?.toLocaleString()}</span>}
        {deal.probability > 0 && <span style={{ fontSize: 11, color: 'var(--text3)' }}>{deal.probability}%</span>}
        {isOverdue && <span style={{ fontSize: 10, color: '#f87171' }}>⚠ Overdue</span>}
      </div>
      {deal.expected_close && <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>Close: {deal.expected_close}</p>}

      {open && (
        <div style={{ marginTop: 10, borderTop: '1px solid var(--border)', paddingTop: 10 }} onClick={e => e.stopPropagation()}>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>Move to:</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {stages.filter(s => s !== deal.stage).map(s => (
              <button key={s} className="btn btn-ghost btn-sm" style={{ fontSize: 11 }} onClick={() => { onMove(deal, s); setOpen(false); }}>{s}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            {deal.contacts?.id && <button className="btn btn-ghost btn-sm" style={{ fontSize: 11 }} onClick={() => navigate('contact_detail', deal.contact_id)}>View School</button>}
            <button className="btn btn-danger btn-sm" style={{ fontSize: 11 }} onClick={() => onDelete(deal.id)}>Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}
