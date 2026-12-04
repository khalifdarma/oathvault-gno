import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CHAIN_ID,
  GNOWEB_BASE,
  MATH_GNOWEB_URL,
  MATH_PKG_PATH,
  REALM_PATH,
  buildTxLink,
  callViaAdena,
  connectAdenaWallet,
  fetchLiveVaultState,
  formatGnot,
  formatUgnot,
  shortAddress,
} from './gnoClient';
import { BuilderPanel } from './components/BuilderPanel';
import type { Escrow, VaultState } from './types';

type MainTab = 'ledger' | 'arbiter' | 'builder';
type StatusFilter = 'ALL' | 'ACTIVE' | 'DISPUTED' | 'SETTLED';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [state, setState] = useState<VaultState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<MainTab>('ledger');
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [adenaAddr, setAdenaAddr] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const live = await fetchLiveVaultState();
      setState(live);
      setSelectedId((prev) => {
        if (prev && live.escrows.some((e) => e.id === prev)) return prev;
        return live.escrows.length > 0 ? live.escrows[0].id : null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const filteredEscrows = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return [...state.escrows]
      .reverse()
      .filter((e) => {
        if (filter === 'ACTIVE' && e.status !== 'ACTIVE') return false;
        if (filter === 'DISPUTED' && e.status !== 'DISPUTED') return false;
        if (filter === 'SETTLED' && (e.status === 'ACTIVE' || e.status === 'DISPUTED')) return false;
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          e.buyer.toLowerCase().includes(q) ||
          e.contractor.toLowerCase().includes(q) ||
          String(e.id) === q
        );
      });
  }, [state, filter, search]);

  const selectedEscrow: Escrow | null = useMemo(() => {
    if (!state) return null;
    if (selectedId != null) {
      const found = state.escrows.find((e) => e.id === selectedId);
      if (found) return found;
    }
    return filteredEscrows[0] || state.escrows[0] || null;
  }, [state, selectedId, filteredEscrows]);

  const disputedEscrows = useMemo(() => {
    if (!state) return [];
    return [...state.escrows].reverse().filter((e) => e.status === 'DISPUTED');
  }, [state]);

  async function handleCopy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 1600);
  }

  async function handleConnectAdena() {
    setWalletNotice(null);
    try {
      const acct = await connectAdenaWallet();
      setAdenaAddr(acct.address);
      setWalletNotice(`Connected Adena: ${shortAddress(acct.address)} (${acct.chainId})`);
    } catch (err) {
      setWalletNotice(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleAdenaAction(func: string, args: string[]) {
    if (!adenaAddr) {
      setWalletNotice('Connect Adena Wallet first, or use the direct gnoweb txlink button.');
      return;
    }
    setWalletNotice(`Requesting Adena signature for ${func}...`);
    try {
      const hash = await callViaAdena(adenaAddr, func, args, 0);
      setWalletNotice(`${func} broadcast on ${CHAIN_ID} (hash: ${hash}). Refreshing...`);
      setTimeout(() => loadState(), 3500);
    } catch (err) {
      setWalletNotice(err instanceof Error ? err.message : String(err));
    }
  }

  const rpcCrossCheckMatches =
    state && state.rpcBankBalance !== undefined ? state.rpcBankBalance === state.vaultBalance : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">OV</div>
            <div>
              <div className="brand-title">OathVault</div>
              <div className="brand-sub">Milestone Escrow &amp; Solvency Ledger on Gno.land</div>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="pill pill-live mono">
              <span className="live-dot" aria-hidden="true" />
              {CHAIN_ID} {state ? `#${state.chainHeight.toLocaleString('en-US')}` : 'connecting'}
            </span>
            <button type="button" className="btn btn-sm" onClick={loadState} disabled={loading}>
              {loading ? 'Syncing...' : 'Refresh RPC'}
            </button>
            <button type="button" className="btn btn-sm" onClick={handleConnectAdena}>
              {adenaAddr ? `Adena: ${shortAddress(adenaAddr)}` : 'Connect Adena'}
            </button>
            <a className="btn btn-sm" href={GNOWEB_BASE} target="_blank" rel="noreferrer">
              Open gnoweb
            </a>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle light and dark theme"
            >
              {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {walletNotice && <div className="callout callout-ok">{walletNotice}</div>}
        {error && (
          <div className="callout callout-err">
            Failed to query <span className="mono">{CHAIN_ID}</span> RPC: {error}.{' '}
            <button type="button" className="btn btn-sm" onClick={loadState}>Retry</button>
          </div>
        )}

        <section className="solvency-strip" aria-label="Live Vault Metrics">
          <div className="kpi-card">
            <div className="kpi-label">On-Chain Solvency</div>
            <div className="kpi-value">
              {state ? (state.solvent ? '100% Backed' : 'Deficit Alert') : 'Loading...'}
            </div>
            <div className="kpi-sub mono">
              Vault: {state ? formatGnot(state.vaultBalance) : '-'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Locked Liabilities (TVL)</div>
            <div className="kpi-value tabular">{state ? formatGnot(state.totalLocked) : '-'}</div>
            <div className="kpi-sub">
              {state ? `${state.activeCount} active, ${state.disputedCount} disputed` : 'Querying realm'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Cumulative Released</div>
            <div className="kpi-value tabular">{state ? formatGnot(state.totalReleased) : '-'}</div>
            <div className="kpi-sub">
              {state ? `Across ${state.totalEscrows} on-chain escrows` : '-'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Cumulative Refunded</div>
            <div className="kpi-value tabular">{state ? formatGnot(state.totalRefunded) : '-'}</div>
            <div className="kpi-sub">
              {state ? `${state.settledCount} settled contracts` : '-'}
            </div>
          </div>
        </section>

        {state && (
          <section className="solvency-proof-bar" aria-label="Independent RPC Proof">
            <div className="solvency-proof-meta">
              <span>
                <strong>Realm:</strong>{' '}
                <a className="mono" href={GNOWEB_BASE} target="_blank" rel="noreferrer">{REALM_PATH}</a>
              </span>
              <span>
                <strong>Pure Math Pkg:</strong>{' '}
                <a className="mono" href={MATH_GNOWEB_URL} target="_blank" rel="noreferrer">{MATH_PKG_PATH}</a>
              </span>
              <span>
                <strong>Vault Bank Cross-Check:</strong>{' '}
                <span className="mono">
                  {state.rpcBankBalance !== undefined
                    ? `${formatUgnot(state.rpcBankBalance)} (${rpcCrossCheckMatches ? 'MATCHES REALM' : 'DIFF'})`
                    : formatUgnot(state.vaultBalance)}
                </span>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm mono"
              onClick={() => handleCopy('vault', state.vaultAddress)}
            >
              {copiedText === 'vault' ? 'Copied Vault Address' : `Vault ${shortAddress(state.vaultAddress)}`}
            </button>
          </section>
        )}

        <div className="tabs-bar">
          <div className="tabs-list" role="tablist" aria-label="OathVault Views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ledger'}
              className={`tab-btn ${tab === 'ledger' ? 'active' : ''}`}
              onClick={() => setTab('ledger')}
            >
              Escrow Ledger ({state?.totalEscrows ?? 0})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'arbiter'}
              className={`tab-btn ${tab === 'arbiter' ? 'active' : ''}`}
              onClick={() => setTab('arbiter')}
            >
              Arbiter Docket ({state?.disputedCount ?? 0})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'builder'}
              className={`tab-btn ${tab === 'builder' ? 'active' : ''}`}
              onClick={() => setTab('builder')}
            >
              Create Escrow &amp; Split Simulator
            </button>
          </div>

          <a className="btn btn-sm mono" href={`${GNOWEB_BASE}:api/state.json`} target="_blank" rel="noreferrer">
            Raw api/state.json
          </a>
        </div>

        {tab === 'ledger' && (
          <div className="workspace-grid">
            <section className="panel" aria-label="Escrow List">
              <div className="filter-row">
                {(['ALL', 'ACTIVE', 'DISPUTED', 'SETTLED'] as StatusFilter[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`filter-chip ${filter === st ? 'active' : ''}`}
                    onClick={() => setFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
                <input
                  id="escrow-search"
                  name="escrow-search"
                  type="search"
                  aria-label="Filter escrows by title, address, or ID"
                  className="search-input"
                  placeholder="Search by title, ID, or g1 address..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="escrow-list">
                {filteredEscrows.map((e) => {
                  const pct = e.totalAmount > 0 ? Math.round((e.releasedAmount / e.totalAmount) * 100) : 0;
                  const isSel = selectedEscrow?.id === e.id;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      className={`escrow-row ${isSel ? 'selected' : ''}`}
                      onClick={() => setSelectedId(e.id)}
                    >
                      <div className="escrow-row-top">
                        <span className="escrow-title">
                          <span className="mono" style={{ color: 'var(--text-muted)', marginRight: 6 }}>#{e.id}</span>
                          {e.title}
                        </span>
                        <span className={`status-badge status-${e.status}`}>{e.status}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                        <span className="mono">Total {formatGnot(e.totalAmount)}</span>
                        <span className="mono">Locked {formatGnot(e.remainingAmount)}</span>
                      </div>
                      <div className="progress-track" aria-label={`${pct}% released`}>
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </button>
                  );
                })}
                {!loading && filteredEscrows.length === 0 && (
                  <div className="panel-body" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    No escrows match the active filter.
                  </div>
                )}
              </div>
            </section>

            <section className="panel" aria-label="Escrow Dossier">
              {selectedEscrow && state ? (
                <>
                  <div className="panel-header">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <h2>
                          <span className="mono" style={{ color: 'var(--text-muted)' }}>#{selectedEscrow.id}</span>{' '}
                          {selectedEscrow.title}
                        </h2>
                        <span className={`status-badge status-${selectedEscrow.status}`}>
                          {selectedEscrow.status}
                        </span>
                      </div>
                      {selectedEscrow.summary && (
                        <div className="brand-sub" style={{ marginTop: 4 }}>{selectedEscrow.summary}</div>
                      )}
                    </div>
                    <a
                      className="btn btn-sm"
                      href={`${GNOWEB_BASE}:escrow/${selectedEscrow.id}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View in gnoweb
                    </a>
                  </div>

                  <div className="panel-body">
                    <div className="meta-grid">
                      <div className="meta-box">
                        <div className="meta-box-label">Buyer</div>
                        <div className="meta-box-value mono">{shortAddress(selectedEscrow.buyer)}</div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginTop: 6 }}
                          onClick={() => handleCopy(`buyer-${selectedEscrow.id}`, selectedEscrow.buyer)}
                        >
                          {copiedText === `buyer-${selectedEscrow.id}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Contractor</div>
                        <div className="meta-box-value mono">{shortAddress(selectedEscrow.contractor)}</div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginTop: 6 }}
                          onClick={() => handleCopy(`contractor-${selectedEscrow.id}`, selectedEscrow.contractor)}
                        >
                          {copiedText === `contractor-${selectedEscrow.id}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Neutral Arbiter</div>
                        <div className="meta-box-value mono">{shortAddress(selectedEscrow.arbiter)}</div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginTop: 6 }}
                          onClick={() => handleCopy(`arbiter-${selectedEscrow.id}`, selectedEscrow.arbiter)}
                        >
                          {copiedText === `arbiter-${selectedEscrow.id}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Funded / Released</div>
                        <div className="meta-box-value mono">{formatGnot(selectedEscrow.totalAmount)}</div>
                        <div className="brand-sub mono">Released: {formatGnot(selectedEscrow.releasedAmount)}</div>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Locked / Refunded</div>
                        <div className="meta-box-value mono">{formatGnot(selectedEscrow.remainingAmount)}</div>
                        <div className="brand-sub mono">Refunded: {formatGnot(selectedEscrow.refundedAmount)}</div>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Block Timeout Window</div>
                        <div className="meta-box-value mono">#{selectedEscrow.deadlineHeight.toLocaleString('en-US')}</div>
                        <div className="brand-sub mono">
                          {selectedEscrow.deadlineHeight > state.chainHeight
                            ? `${(selectedEscrow.deadlineHeight - state.chainHeight).toLocaleString('en-US')} blocks left`
                            : 'Deadline reached'}
                        </div>
                      </div>
                    </div>

                    {(selectedEscrow.status === 'DISPUTED' || selectedEscrow.status === 'RESOLVED') && (
                      <div className={`callout ${selectedEscrow.status === 'DISPUTED' ? 'callout-warn' : 'callout-ok'}`}>
                        <strong>
                          {selectedEscrow.status === 'DISPUTED'
                            ? 'Escrow Frozen in Neutral Arbitration'
                            : `Arbiter Settled (${selectedEscrow.rulingContractorBps} / 10000 bps to Contractor)`}
                        </strong>
                        <div style={{ marginTop: 4 }}>
                          <strong>Dispute Reason:</strong> {selectedEscrow.disputeReason}
                        </div>
                        {selectedEscrow.rulingNote && (
                          <div style={{ marginTop: 4 }}>
                            <strong>Ruling Note:</strong> {selectedEscrow.rulingNote}
                          </div>
                        )}
                      </div>
                    )}

                    <h3 className="section-title">Milestone Tranches &amp; SHA-256 Proofs</h3>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Deliverable</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Proof &amp; SHA-256</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedEscrow.milestones.map((m) => {
                            const canAct =
                              selectedEscrow.status === 'ACTIVE' &&
                              (m.status === 'PENDING' || m.status === 'SUBMITTED');
                            const releaseLink = buildTxLink('ReleaseMilestone', {
                              escrowID: String(selectedEscrow.id),
                              milestoneIdx: String(m.index),
                            });
                            const submitLink = buildTxLink('SubmitDeliverable', {
                              escrowID: String(selectedEscrow.id),
                              milestoneIdx: String(m.index),
                              proofURI: 'https://github.com/org/repo/releases/tag/v1',
                              artifactSHA256: '',
                              note: 'Deliverable ready for verification',
                            });
                            return (
                              <tr key={m.index}>
                                <td className="mono">{m.index}</td>
                                <td>
                                  <div style={{ fontWeight: 600 }}>{m.title}</div>
                                  {m.deliveryNote && (
                                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                      {m.deliveryNote}
                                    </div>
                                  )}
                                </td>
                                <td className="mono" style={{ whiteSpace: 'nowrap' }}>{formatGnot(m.amount)}</td>
                                <td>
                                  <span className={`status-badge status-${m.status}`}>{m.status}</span>
                                </td>
                                <td>
                                  {m.proofURI ? (
                                    <div>
                                      <a
                                        href={m.proofURI}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{ textDecoration: 'underline', fontSize: 12, wordBreak: 'break-all' }}
                                      >
                                        {m.proofURI}
                                      </a>
                                      {m.artifactSHA256 && (
                                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                                          sha256: {m.artifactSHA256.slice(0, 18)}...
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Awaiting delivery</span>
                                  )}
                                </td>
                                <td>
                                  {canAct ? (
                                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                      <a className="btn btn-sm" href={submitLink} target="_blank" rel="noreferrer">
                                        Submit
                                      </a>
                                      <a className="btn btn-sm btn-primary" href={releaseLink} target="_blank" rel="noreferrer">
                                        Release
                                      </a>
                                      {adenaAddr && (
                                        <button
                                          type="button"
                                          className="btn btn-sm"
                                          onClick={() =>
                                            handleAdenaAction('ReleaseMilestone', [
                                              String(selectedEscrow.id),
                                              String(m.index),
                                            ])
                                          }
                                        >
                                          Adena Release
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Closed</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {selectedEscrow.status === 'ACTIVE' && selectedEscrow.remainingAmount > 0 && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                        <a
                          className="btn btn-sm"
                          href={buildTxLink('RaiseDispute', {
                            escrowID: String(selectedEscrow.id),
                            reason: 'Scope disagreement submitted to neutral arbiter',
                          })}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Raise Dispute (txlink)
                        </a>
                        <a
                          className="btn btn-sm"
                          href={buildTxLink('ClaimTimeoutRefund', { escrowID: String(selectedEscrow.id) })}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Claim Timeout Refund (txlink)
                        </a>
                      </div>
                    )}

                    <h3 className="section-title">Immutable On-Chain Audit Log ({selectedEscrow.events.length})</h3>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Block</th>
                            <th>Action</th>
                            <th>Actor</th>
                            <th>Amount</th>
                            <th>Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedEscrow.events.map((ev, idx) => (
                            <tr key={idx}>
                              <td className="mono">#{ev.height}</td>
                              <td className="mono" style={{ fontWeight: 600 }}>{ev.action}</td>
                              <td className="mono">{shortAddress(ev.actor)}</td>
                              <td className="mono" style={{ whiteSpace: 'nowrap' }}>{formatGnot(ev.amount)}</td>
                              <td>{ev.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="panel-body" style={{ color: 'var(--text-muted)' }}>
                  {loading ? 'Loading live state from Gno.land onyx-1...' : 'Select an escrow from the ledger.'}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'arbiter' && (
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Neutral Arbiter Docket</h2>
                <div className="brand-sub">
                  Frozen escrows awaiting zero-dust basis-point split rulings from their designated arbiter.
                </div>
              </div>
              <a className="btn btn-sm" href={`${GNOWEB_BASE}:arbiter`} target="_blank" rel="noreferrer">
                Open gnoweb Arbiter Route
              </a>
            </div>
            <div className="panel-body">
              {disputedEscrows.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                  No disputed escrows currently pending arbitration on onyx-1.
                </div>
              ) : (
                disputedEscrows.map((e) => (
                  <article
                    key={e.id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 8,
                      padding: 16,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <h3>
                        <span className="mono" style={{ color: 'var(--text-muted)' }}>#{e.id}</span> {e.title}
                      </h3>
                      <span className="status-badge status-DISPUTED">DISPUTED</span>
                    </div>
                    <p style={{ margin: '8px 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                      <strong>Reason:</strong> {e.disputeReason}
                    </p>
                    <div className="meta-grid">
                      <div className="meta-box">
                        <div className="meta-box-label">Remaining Locked</div>
                        <div className="meta-box-value mono">{formatGnot(e.remainingAmount)}</div>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Designated Arbiter</div>
                        <div className="meta-box-value mono">{shortAddress(e.arbiter)}</div>
                      </div>
                      <div className="meta-box">
                        <div className="meta-box-label">Raised By</div>
                        <div className="meta-box-value mono">{shortAddress(e.disputeRaisedBy)}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {[
                        { bps: 10000, label: '100% Contractor', note: 'Deliverable verified; full payout to contractor.' },
                        { bps: 7000, label: '70 / 30 Split', note: 'Substantial completion; 70/30 zero-dust split.' },
                        { bps: 5000, label: '50 / 50 Split', note: 'Shared variance; equal 50/50 split.' },
                        { bps: 0, label: '100% Buyer Refund', note: 'Deliverable unverified; full refund to buyer.' },
                      ].map((opt) => (
                        <a
                          key={opt.bps}
                          className="btn btn-sm"
                          href={buildTxLink('ResolveDispute', {
                            escrowID: String(e.id),
                            contractorBps: String(opt.bps),
                            ruling: opt.note,
                          })}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {opt.label} (txlink)
                        </a>
                      ))}
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setSelectedId(e.id);
                          setTab('ledger');
                        }}
                      >
                        Inspect Full Dossier
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {tab === 'builder' && <BuilderPanel adenaAddress={adenaAddr} onRefresh={loadState} />}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>
            OathVault reads live state directly from <span className="mono">{CHAIN_ID}</span> JSON-RPC with zero
            backend proxy or cached mock data.
          </span>
          <span className="mono">
            Last sync: {state ? new Date(state.fetchedAt).toLocaleTimeString() : 'pending'}
          </span>
        </div>
      </footer>
    </div>
  );
}
export default App;
