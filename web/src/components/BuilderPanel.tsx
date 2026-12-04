import { useState } from 'react';
import {
  DEFAULT_ARBITER,
  DEFAULT_CONTRACTOR,
  buildGnokeyCommand,
  buildTxLink,
  callViaAdena,
  computeSplitExact,
  formatGnot,
  formatUgnot,
} from '../gnoClient';

interface MilestoneDraft {
  title: string;
  ugnot: string;
}

interface BuilderPanelProps {
  adenaAddress: string | null;
  onRefresh: () => void;
}

export function BuilderPanel({ adenaAddress, onRefresh }: BuilderPanelProps) {
  const [title, setTitle] = useState('Realm Audit & Integration');
  const [summary, setSummary] = useState('Two-tranche deliverable escrow backed 1:1 in ugnot.');
  const [contractor, setContractor] = useState(DEFAULT_CONTRACTOR);
  const [arbiter, setArbiter] = useState(DEFAULT_ARBITER);
  const [durationBlocks, setDurationBlocks] = useState('50000');
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([
    { title: 'Architecture & Threat Model', ugnot: '1000000' },
    { title: 'Implementation & Unit Tests', ugnot: '2000000' },
  ]);
  const [copied, setCopied] = useState(false);
  const [txStatus, setTxStatus] = useState<string | null>(null);
  const [txErr, setTxErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Arbiter Split Simulator state
  const [simRemaining, setSimRemaining] = useState('3000001');
  const [simBps, setSimBps] = useState(7000);

  const parsedAmounts = milestones.map((m) => Math.max(0, parseInt(m.ugnot || '0', 10) || 0));
  const totalUgnot = parsedAmounts.reduce((a, b) => a + b, 0);
  const milestoneSpecs = milestones
    .map((m, idx) => `${m.title.trim() || `Milestone ${idx + 1}`}:${parsedAmounts[idx]}`)
    .join('|');

  const isValid =
    title.trim().length > 0 &&
    contractor.trim().startsWith('g1') &&
    arbiter.trim().startsWith('g1') &&
    contractor.trim() !== arbiter.trim() &&
    parsedAmounts.every((a) => a > 0) &&
    Number(durationBlocks) >= 10;

  const txLinkUrl = buildTxLink(
    'CreateEscrow',
    {
      contractor: contractor.trim(),
      arbiter: arbiter.trim(),
      title: title.trim(),
      summary: summary.trim(),
      durationBlocks: durationBlocks.trim(),
      milestoneSpecs,
    },
    totalUgnot
  );

  const gnokeyCmd = buildGnokeyCommand(
    'CreateEscrow',
    [contractor.trim(), arbiter.trim(), title.trim(), summary.trim(), durationBlocks.trim(), milestoneSpecs],
    totalUgnot
  );

  const simRemNum = Math.max(0, parseInt(simRemaining || '0', 10) || 0);
  const split = computeSplitExact(simRemNum, simBps);

  function addMilestone() {
    if (milestones.length >= 6) return;
    setMilestones([...milestones, { title: `Deliverable ${milestones.length + 1}`, ugnot: '1000000' }]);
  }

  function removeMilestone(idx: number) {
    if (milestones.length <= 1) return;
    setMilestones(milestones.filter((_, i) => i !== idx));
  }

  function updateMilestone(idx: number, field: keyof MilestoneDraft, value: string) {
    setMilestones(milestones.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  }

  async function handleCopyCmd() {
    await navigator.clipboard.writeText(gnokeyCmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleAdenaCreate() {
    if (!adenaAddress || !isValid) return;
    setSubmitting(true);
    setTxErr(null);
    setTxStatus(null);
    try {
      const hash = await callViaAdena(
        adenaAddress,
        'CreateEscrow',
        [contractor.trim(), arbiter.trim(), title.trim(), summary.trim(), durationBlocks.trim(), milestoneSpecs],
        totalUgnot
      );
      setTxStatus(`Transaction broadcast on onyx-1 (hash: ${hash}). Refreshing ledger...`);
      setTimeout(() => onRefresh(), 3500);
    } catch (err) {
      setTxErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="builder-grid">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Create Live Milestone Escrow</h2>
            <div className="brand-sub">Compiles exact CreateEscrow parameters for Adena, gnoweb txlink, or gnokey CLI.</div>
          </div>
          <span className="pill mono">{formatGnot(totalUgnot)}</span>
        </div>
        <div className="panel-body">
          <div className="field-group">
            <label className="field-label" htmlFor="ov-title">Engagement Title</label>
            <input
              id="ov-title"
              className="field-input"
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="ov-summary">Scope Summary</label>
            <input
              id="ov-summary"
              className="field-input"
              value={summary}
              maxLength={240}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="ov-contractor">Contractor Address (g1...)</label>
              <input
                id="ov-contractor"
                className="field-input mono"
                value={contractor}
                onChange={(e) => setContractor(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="ov-arbiter">Neutral Arbiter Address (g1...)</label>
              <input
                id="ov-arbiter"
                className="field-input mono"
                value={arbiter}
                onChange={(e) => setArbiter(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="ov-duration">Timeout Window (blocks, min 10)</label>
            <input
              id="ov-duration"
              className="field-input mono"
              type="number"
              min={10}
              max={10000000}
              value={durationBlocks}
              onChange={(e) => setDurationBlocks(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '14px 0 8px' }}>
            <span className="field-label">Milestones ({milestones.length}/6)</span>
            <button type="button" className="btn btn-sm" onClick={addMilestone} disabled={milestones.length >= 6}>
              + Add Tranche
            </button>
          </div>

          {milestones.map((m, idx) => (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr) auto',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <input
                aria-label={`Milestone ${idx + 1} title`}
                className="field-input"
                placeholder="Milestone title"
                value={m.title}
                onChange={(e) => updateMilestone(idx, 'title', e.target.value)}
              />
              <input
                aria-label={`Milestone ${idx + 1} amount in ugnot`}
                className="field-input mono"
                placeholder="ugnot"
                value={m.ugnot}
                onChange={(e) => updateMilestone(idx, 'ugnot', e.target.value.replace(/[^0-9]/g, ''))}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => removeMilestone(idx)}
                disabled={milestones.length <= 1}
              >
                Remove
              </button>
            </div>
          ))}

          <div className="callout callout-ok" style={{ marginTop: 12 }}>
            Exact deposit attached via <span className="mono">unsafe.OriginSend()</span>:{' '}
            <strong className="mono">{formatGnot(totalUgnot)}</strong> ({formatUgnot(totalUgnot)})
          </div>

          {txStatus && <div className="callout callout-ok">{txStatus}</div>}
          {txErr && <div className="callout callout-err">{txErr}</div>}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!adenaAddress || !isValid || submitting}
              onClick={handleAdenaCreate}
              title={adenaAddress ? 'Execute CreateEscrow via Adena Wallet' : 'Connect Adena Wallet in header first'}
            >
              {submitting ? 'Signing...' : adenaAddress ? 'Execute via Adena Wallet' : 'Connect Adena to Execute'}
            </button>
            <a
              className="btn"
              href={txLinkUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open Pre-filled gnoweb txlink
            </a>
            <button type="button" className="btn" onClick={handleCopyCmd}>
              {copied ? 'Copied gnokey CLI' : 'Copy gnokey CLI'}
            </button>
          </div>

          <div className="field-label">Generated gnokey CLI Command</div>
          <pre className="code-block">{gnokeyCmd}</pre>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Zero-Dust Arbiter Split Simulator</h2>
            <div className="brand-sub">Exact mirror of on-chain <span className="mono">p/.../oathmath.ComputeSplit</span></div>
          </div>
        </div>
        <div className="panel-body">
          <div className="field-group">
            <label className="field-label" htmlFor="sim-rem">Remaining Locked Balance (ugnot)</label>
            <input
              id="sim-rem"
              className="field-input mono"
              value={simRemaining}
              onChange={(e) => setSimRemaining(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sim-bps">
              Contractor Allocation: <span className="mono">{simBps} bps ({(simBps / 100).toFixed(2)}%)</span>
            </label>
            <input
              id="sim-bps"
              type="range"
              min={0}
              max={10000}
              step={1}
              value={simBps}
              onChange={(e) => setSimBps(Number(e.target.value))}
              style={{ width: '100%' }}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {[0, 3333, 5000, 7000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`filter-chip mono ${simBps === preset ? 'active' : ''}`}
                  onClick={() => setSimBps(preset)}
                >
                  {preset} bps
                </button>
              ))}
            </div>
          </div>

          <div className="meta-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginTop: 14 }}>
            <div className="meta-box">
              <div className="meta-box-label">To Contractor</div>
              <div className="meta-box-value mono">{formatGnot(split.toContractor)}</div>
              <div className="brand-sub mono">{formatUgnot(split.toContractor)}</div>
            </div>
            <div className="meta-box">
              <div className="meta-box-label">Refund to Buyer</div>
              <div className="meta-box-value mono">{formatGnot(split.toBuyer)}</div>
              <div className="brand-sub mono">{formatUgnot(split.toBuyer)}</div>
            </div>
          </div>

          <div className="callout callout-ok mono" style={{ fontSize: 12 }}>
            Invariant check: {split.toContractor} + {split.toBuyer} == {simRemNum} ugnot (0 dust lost)
          </div>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 0 }}>
            On Gno.land, <span className="mono">oathmath.ComputeSplit</span> uses 128-bit integer division via{' '}
            <span className="mono">math/bits.Mul64</span> and <span className="mono">bits.Div64</span>, then assigns the
            exact remainder (<span className="mono">remaining - toContractor</span>) to the buyer so no micro-GNOT is
            ever stranded in the realm vault.
          </p>
        </div>
      </section>
    </div>
  );
}
