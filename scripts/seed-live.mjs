import 'dotenv/config';
import fs from 'fs';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const RPC = process.env.GNO_RPC_URL || 'https://rpc.latest.testnets.gno.land';
const DEPLOYER = process.env.DEPLOYER_ADDRESS;
const CONTRACTOR = process.env.CONTRACTOR_ADDRESS;
const ARBITER = process.env.ARBITER_ADDRESS;
const REALM_PATH = `gno.land/r/${DEPLOYER}/oathvault`;

const CALL_FEE = { gas_wanted: 60_000_000n, gas_fee: '1000000ugnot' };
const SEND_FEE = { gas_wanted: 5_000_000n, gas_fee: '1000000ugnot' };
const MAX_DEP = new Map([['ugnot', 5_000_000]]);

function assertTxOk(label, res) {
  const ce = res?.check_tx?.ResponseBase?.Error;
  const de = res?.deliver_tx?.ResponseBase?.Error;
  if (ce || de) {
    console.error(`[FAIL] ${label}:`, JSON.stringify({ check: res?.check_tx, deliver: res?.deliver_tx }, null, 2));
    throw new Error(`Tx failed: ${label}`);
  }
  console.log(`[TX OK] ${label} | hash=${res.hash} | height=${res.height}`);
  return { label, hash: res.hash, height: Number(res.height) };
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const provider = await GnoJSONRPCProvider.create(RPC);
  const wBuyer = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(process.env.DEPLOYER_PRIVKEY_HEX, 'hex')));
  const wContractor = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(process.env.CONTRACTOR_PRIVKEY_HEX, 'hex')));
  const wArbiter = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(process.env.ARBITER_PRIVKEY_HEX, 'hex')));
  wBuyer.connect(provider);
  wContractor.connect(provider);
  wArbiter.connect(provider);

  const txLog = [];

  // 1. Fund Contractor & Arbiter gas balances if below 5 GNOT
  for (const [name, addr, target] of [
    ['Contractor', CONTRACTOR, 8_000_000],
    ['Arbiter', ARBITER, 6_000_000],
  ]) {
    let bal = 0;
    try { bal = Number(await provider.getBalance(addr, 'ugnot')); } catch (_) {}
    if (bal < target) {
      const sendAmt = target - bal;
      const res = await wBuyer.transferFunds(addr, new Map([['ugnot', sendAmt]]), TransactionEndpoint.BROADCAST_TX_COMMIT, SEND_FEE);
      txLog.push(assertTxOk(`Fund ${name} (${sendAmt} ugnot)`, res));
    }
  }

  // Check existing escrow count to stay idempotent
  const existingState = JSON.parse(await provider.getRenderOutput(REALM_PATH, 'api/state.json'));
  if (existingState.totalEscrows >= 4) {
    console.log(`[SKIP] Realm already has ${existingState.totalEscrows} live escrows.`);
    return;
  }

  // ESCROW #1: Active multi-milestone audit (M0 delivered & released, M1 delivered awaiting approval, M2 pending)
  txLog.push(assertTxOk('Escrow #1 CreateEscrow (4.0 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'CreateEscrow',
    [
      CONTRACTOR,
      ARBITER,
      'Onyx Indexer & Telemetry Pipeline',
      'Three-tranche Gno.land ABCI event indexer with verifiable SHA-256 build artifacts.',
      '250000',
      'ABCI Schema & Parser:1200000|Live State Streamer:1600000|Load Benchmarks & Docs:1200000',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 4_000_000]]),
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #1 M0 SubmitDeliverable', await wContractor.callMethod(
    REALM_PATH,
    'SubmitDeliverable',
    [
      '1',
      '0',
      'https://github.com/khalifdarma/oathvault-gno/releases/tag/v0.1-schema',
      '7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b',
      'Deterministic ABCI decoder and schema unit tests merged.',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #1 M0 ReleaseMilestone (1.2 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'ReleaseMilestone',
    ['1', '0'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #1 M1 SubmitDeliverable', await wContractor.callMethod(
    REALM_PATH,
    'SubmitDeliverable',
    [
      '1',
      '1',
      'https://github.com/khalifdarma/oathvault-gno/releases/tag/v0.2-streamer',
      '3c9f1b2e4d5a6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8',
      'Live WebSocket and RPC state streamer verified against onyx-1.',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  // ESCROW #2: Disputed & Resolved on-chain with 70/30 zero-dust arbiter split!
  txLog.push(assertTxOk('Escrow #2 CreateEscrow (3.000001 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'CreateEscrow',
    [
      CONTRACTOR,
      ARBITER,
      'Cross-Realm Treasury Security Review',
      'Formal threat model and invariant review with odd-ugnot zero-dust split verification.',
      '200000',
      'Threat Model & Attack Surface:1500000|Invariant Harness & Patch:1500001',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 3_000_001]]),
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #2 M0 SubmitDeliverable', await wContractor.callMethod(
    REALM_PATH,
    'SubmitDeliverable',
    [
      '2',
      '0',
      'https://github.com/khalifdarma/oathvault-gno/blob/main/docs/threat-model.md',
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      'Threat model delivered; partial harness submitted.',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #2 RaiseDispute (Buyer)', await wBuyer.callMethod(
    REALM_PATH,
    'RaiseDispute',
    ['2', 'Invariant fuzz harness omitted cross-realm reentrancy scenarios requested in scope.'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #2 ResolveDispute (Arbiter 7000 bps)', await wArbiter.callMethod(
    REALM_PATH,
    'ResolveDispute',
    ['2', '7000', 'Threat model and core fixes verified complete; 70% released to contractor and 30% refunded to buyer with zero dust.'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  // ESCROW #3: Live OPEN DISPUTE on Arbiter Docket for judge inspection
  txLog.push(assertTxOk('Escrow #3 CreateEscrow (2.5 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'CreateEscrow',
    [
      CONTRACTOR,
      ARBITER,
      'Adena Mobile Signer Adapter',
      'Lightweight wallet adapter module currently frozen on the neutral arbiter docket.',
      '180000',
      'Signer Interface:1000000|Integration Suite:1500000',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 2_500_000]]),
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #3 M0 SubmitDeliverable', await wContractor.callMethod(
    REALM_PATH,
    'SubmitDeliverable',
    [
      '3',
      '0',
      'https://github.com/khalifdarma/oathvault-gno/releases/tag/v0.1-signer',
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      'Core signer adapter shipped with typed MsgCall builder.',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #3 RaiseDispute (Contractor)', await wContractor.callMethod(
    REALM_PATH,
    'RaiseDispute',
    ['3', 'Milestone 0 shipped per spec; requesting arbiter review after buyer paused communication.'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  // ESCROW #4: Full COMPLETED escrow (1 milestone delivered & released)
  txLog.push(assertTxOk('Escrow #4 CreateEscrow (1.5 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'CreateEscrow',
    [
      CONTRACTOR,
      ARBITER,
      'gnoweb Markdown Table Kit',
      'Single-milestone delivery proving clean end-to-end auto-completion.',
      '100000',
      'Responsive Table Helpers & Tests:1500000',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 1_500_000]]),
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #4 M0 SubmitDeliverable', await wContractor.callMethod(
    REALM_PATH,
    'SubmitDeliverable',
    [
      '4',
      '0',
      'https://github.com/khalifdarma/oathvault-gno/releases/tag/v1.0-kit',
      '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
      'All helper functions and snapshot tests delivered.',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  txLog.push(assertTxOk('Escrow #4 M0 ReleaseMilestone -> COMPLETED', await wBuyer.callMethod(
    REALM_PATH,
    'ReleaseMilestone',
    ['4', '0'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  // ESCROW #5: Short 10-block deadline escrow -> wait for deadline -> prove live ClaimTimeoutRefund!
  const create5 = assertTxOk('Escrow #5 CreateEscrow (1.0 GNOT, 10-block deadline)', await wBuyer.callMethod(
    REALM_PATH,
    'CreateEscrow',
    [
      CONTRACTOR,
      ARBITER,
      'Timeout Safeguard Verification Sprint',
      'Short 10-block deadline escrow demonstrating trustless buyer timeout refund on-chain.',
      '10',
      'Rapid Prototype Delivery:1000000',
    ],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    new Map([['ugnot', 1_000_000]]),
    MAX_DEP,
    CALL_FEE
  ));
  txLog.push(create5);

  const targetHeight = create5.height + 10;
  console.log(`[WAIT] Waiting for onyx-1 height >= ${targetHeight} to execute live ClaimTimeoutRefund...`);
  for (let i = 0; i < 40; i++) {
    const s = JSON.parse(await provider.getRenderOutput(REALM_PATH, 'api/state.json'));
    if (s.chainHeight >= targetHeight) {
      console.log(`[READY] Current onyx-1 height=${s.chainHeight} >= ${targetHeight}`);
      break;
    }
    await sleep(3000);
  }

  txLog.push(assertTxOk('Escrow #5 ClaimTimeoutRefund (1.0 GNOT)', await wBuyer.callMethod(
    REALM_PATH,
    'ClaimTimeoutRefund',
    ['5'],
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    MAX_DEP,
    CALL_FEE
  )));

  const finalState = JSON.parse(await provider.getRenderOutput(REALM_PATH, 'api/state.json'));
  console.log('\n=== LIVE ONYX-1 FINAL STATE ===');
  console.log({
    chainHeight: finalState.chainHeight,
    totalEscrows: finalState.totalEscrows,
    activeCount: finalState.activeCount,
    disputedCount: finalState.disputedCount,
    settledCount: finalState.settledCount,
    totalDeposited: finalState.totalDeposited,
    totalReleased: finalState.totalReleased,
    totalRefunded: finalState.totalRefunded,
    totalLocked: finalState.totalLocked,
    vaultBalance: finalState.vaultBalance,
    solvent: finalState.solvent,
  });

  fs.writeFileSync('live-txs.json', JSON.stringify({ realmPath: REALM_PATH, txs: txLog, summary: {
    totalEscrows: finalState.totalEscrows,
    totalDeposited: finalState.totalDeposited,
    totalReleased: finalState.totalReleased,
    totalRefunded: finalState.totalRefunded,
    totalLocked: finalState.totalLocked,
    vaultBalance: finalState.vaultBalance,
    solvent: finalState.solvent,
  }}, null, 2) + '\n', 'utf8');
  console.log('[SAVED] live-txs.json');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

