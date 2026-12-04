import type { VaultState } from './types';

export const RPC_URL = 'https://rpc.latest.testnets.gno.land';
export const CHAIN_ID = 'onyx-1';
export const DEPLOYER_ADDR = 'g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s';
export const DEFAULT_CONTRACTOR = 'g1n07dt3kr7d6k6rucyrvcukcl0m46jtevt8tqcr';
export const DEFAULT_ARBITER = 'g1xzwyzev3mnrepjcy77fcgnz29290a96y2zhdxu';
export const REALM_PATH = `gno.land/r/${DEPLOYER_ADDR}/oathvault`;
export const MATH_PKG_PATH = `gno.land/p/${DEPLOYER_ADDR}/oathmath`;
export const GNOWEB_BASE = `https://onyx.testnets.gno.land/r/${DEPLOYER_ADDR}/oathvault`;
export const MATH_GNOWEB_URL = `https://onyx.testnets.gno.land/p/${DEPLOYER_ADDR}/oathmath`;

function toBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function abciQuery(path: string, data: string): Promise<string> {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'abci_query',
      params: { path, data: data ? toBase64(data) : '' },
    }),
  });
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status}`);
  }
  const json = await res.json();
  const base = json?.result?.response?.ResponseBase;
  if (base?.Error) {
    throw new Error(base?.Log || JSON.stringify(base.Error));
  }
  if (!base?.Data) {
    return '';
  }
  return fromBase64(base.Data);
}

export async function fetchLiveVaultState(): Promise<VaultState> {
  const rawState = await abciQuery('vm/qrender', `${REALM_PATH}:api/state.json`);
  const parsed = JSON.parse(rawState) as VaultState;

  let rpcBankBalance: number | undefined;
  if (parsed.vaultAddress) {
    try {
      const balStr = await abciQuery(`bank/balances/${parsed.vaultAddress}`, '');
      const match = balStr.match(/(\d+)ugnot/);
      if (match) {
        rpcBankBalance = Number(match[1]);
      } else if (balStr.trim() === '' || balStr.trim() === '""') {
        rpcBankBalance = 0;
      }
    } catch {
      rpcBankBalance = undefined;
    }
  }

  return {
    ...parsed,
    rpcBankBalance,
    fetchedAt: new Date().toISOString(),
  };
}

export function formatGnot(ugnot: number): string {
  const neg = ugnot < 0;
  const abs = Math.abs(Math.trunc(ugnot));
  const whole = Math.floor(abs / 1_000_000);
  const frac = String(abs % 1_000_000).padStart(6, '0');
  return `${neg ? '-' : ''}${whole.toLocaleString('en-US')}.${frac} GNOT`;
}

export function formatUgnot(ugnot: number): string {
  return `${Math.trunc(ugnot).toLocaleString('en-US')} ugnot`;
}

export function shortAddress(addr: string): string {
  if (!addr || addr.length <= 16) return addr || '-';
  return `${addr.slice(0, 9)}...${addr.slice(-6)}`;
}

export function computeSplitExact(remainingUgnot: number, contractorBps: number): {
  toContractor: number;
  toBuyer: number;
} {
  const rem = BigInt(Math.max(0, Math.trunc(remainingUgnot)));
  const bps = BigInt(Math.min(10000, Math.max(0, Math.trunc(contractorBps))));
  const toC = (rem * bps) / 10000n;
  const toB = rem - toC;
  return { toContractor: Number(toC), toBuyer: Number(toB) };
}

export function buildTxLink(func: string, params: Record<string, string>, sendUgnot?: number): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    qs.set(k, v);
  }
  if (sendUgnot && sendUgnot > 0) {
    qs.set('.send', `${Math.trunc(sendUgnot)}ugnot`);
  }
  const encoded = qs.toString();
  return encoded ? `${GNOWEB_BASE}$help&func=${encodeURIComponent(func)}&${encoded}` : `${GNOWEB_BASE}$help&func=${encodeURIComponent(func)}`;
}

export function buildGnokeyCommand(func: string, args: string[], sendUgnot?: number): string {
  const argFlags = args.map((a) => `--args ${JSON.stringify(a)}`).join(' ');
  const sendFlag = sendUgnot && sendUgnot > 0 ? ` --send "${Math.trunc(sendUgnot)}ugnot"` : '';
  return [
    'gnokey maketx call <your-key>',
    `--pkgpath "${REALM_PATH}"`,
    `--func "${func}"`,
    argFlags,
    `${sendFlag} --gas-fee 1000000ugnot --gas-wanted 30000000 --broadcast --chainid ${CHAIN_ID} --remote ${RPC_URL}`,
  ]
    .filter(Boolean)
    .join(' \\\n  ');
}

export async function connectAdenaWallet(): Promise<{ address: string; chainId: string }> {
  if (!window.adena) {
    throw new Error('Adena Wallet extension not detected. Install from adena.app or use the gnoweb txlink buttons.');
  }
  await window.adena.AddEstablish('OathVault');
  const acct = await window.adena.GetAccount();
  if (acct.status !== 'success' || !acct.data?.address) {
    throw new Error(acct.message || 'Unable to read active Adena account.');
  }
  return { address: acct.data.address, chainId: acct.data.chainId };
}

export async function callViaAdena(
  caller: string,
  func: string,
  args: string[],
  sendUgnot = 0
): Promise<string> {
  if (!window.adena) {
    throw new Error('Adena Wallet is not installed in this browser.');
  }
  const res = await window.adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller,
          send: sendUgnot > 0 ? `${Math.trunc(sendUgnot)}ugnot` : '',
          pkg_path: REALM_PATH,
          func,
          args,
        },
      },
    ],
    gasFee: 1000000,
    gasWanted: 30000000,
    memo: `OathVault:${func}`,
  });
  if (res.status !== 'success') {
    throw new Error(res.message || 'Transaction rejected or failed in Adena.');
  }
  return res.data?.hash || 'submitted';
}
