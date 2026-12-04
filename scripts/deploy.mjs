import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { GnoJSONRPCProvider, GnoWallet } from '@gnolang/gno-js-client';
import { TransactionEndpoint } from '@gnolang/tm2-js-client';

const RPC = process.env.GNO_RPC_URL || 'https://rpc.latest.testnets.gno.land';
const DEPLOYER = process.env.DEPLOYER_ADDRESS;
const PRIVKEY_HEX = process.env.DEPLOYER_PRIVKEY_HEX;

if (!DEPLOYER || !PRIVKEY_HEX) {
  throw new Error('Missing DEPLOYER_ADDRESS or DEPLOYER_PRIVKEY_HEX in .env');
}

function loadMemPackage(dir, name, pkgPath) {
  const entries = fs.readdirSync(dir).filter((f) => f === 'gnomod.toml' || f.endsWith('.gno')).sort();
  const files = entries.map((f) => ({
    name: f,
    body: fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n'),
  }));
  return { name, path: pkgPath, files };
}

async function deployIfMissing(wallet, provider, dir, name, pkgPath) {
  try {
    const existing = await provider.getFileContent(pkgPath);
    if (existing && existing.trim().length > 0) {
      console.log(`[SKIP] Already deployed: ${pkgPath}`);
      return { skipped: true, pkgPath };
    }
  } catch (_) {
    // Not deployed yet
  }

  const memPkg = loadMemPackage(dir, name, pkgPath);
  const totalBytes = memPkg.files.reduce((acc, f) => acc + Buffer.byteLength(f.body, 'utf8'), 0);
  console.log(`[DEPLOY] ${pkgPath} (${memPkg.files.length} files, ${totalBytes} bytes)...`);

  const maxDeposit = new Map([['ugnot', 30_000_000]]);
  const fee = {
    gas_wanted: 120_000_000n,
    gas_fee: '6000000ugnot',
  };

  const res = await wallet.deployPackage(
    memPkg,
    TransactionEndpoint.BROADCAST_TX_COMMIT,
    undefined,
    maxDeposit,
    fee
  );

  const checkErr = res?.check_tx?.ResponseBase?.Error;
  const deliverErr = res?.deliver_tx?.ResponseBase?.Error;
  if (checkErr || deliverErr) {
    console.error('[DEPLOY ERROR]', JSON.stringify({ check: res?.check_tx, deliver: res?.deliver_tx }, null, 2));
    throw new Error(`Failed deploying ${pkgPath}`);
  }

  console.log(`[OK] Deployed ${pkgPath}! txHash=${res.hash} height=${res.height}`);
  return { skipped: false, pkgPath, hash: res.hash, height: res.height };
}

async function main() {
  const provider = await GnoJSONRPCProvider.create(RPC);
  const wallet = await GnoWallet.fromPrivateKey(Uint8Array.from(Buffer.from(PRIVKEY_HEX, 'hex')));
  wallet.connect(provider);

  const addr = await wallet.getAddress();
  const bal = await provider.getBalance(addr, 'ugnot');
  console.log(`Deployer: ${addr} | Balance: ${bal} ugnot (${(Number(bal) / 1e6).toFixed(4)} GNOT)`);
  if (Number(bal) < 15_000_000) {
    throw new Error('Deployer needs at least 15 GNOT from https://faucet.gno.land/ (Onyx Faucet onyx-1)');
  }

  const mathPkgPath = `gno.land/p/${DEPLOYER}/oathmath`;
  const vaultPkgPath = `gno.land/r/${DEPLOYER}/oathvault`;

  const r1 = await deployIfMissing(wallet, provider, path.resolve('packages/oathmath'), 'oathmath', mathPkgPath);
  const r2 = await deployIfMissing(wallet, provider, path.resolve('realm/oathvault'), 'oathvault', vaultPkgPath);

  console.log('\n[VERIFY] Fetching live Render("") and Render("api/state.json")...');
  const home = await provider.getRenderOutput(vaultPkgPath, '');
  const stateRaw = await provider.getRenderOutput(vaultPkgPath, 'api/state.json');
  const state = JSON.parse(stateRaw);
  console.log('Render("") length:', home.length, '| Solvent:', state.solvent, '| VaultAddr:', state.vaultAddress);

  const manifest = {
    chainId: 'onyx-1',
    rpcUrl: RPC,
    gnowebUrl: `https://onyx.testnets.gno.land/r/${DEPLOYER}/oathvault`,
    deployer: DEPLOYER,
    oathmath: r1,
    oathvault: r2,
    vaultAddress: state.vaultAddress,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync('deployment.json', JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log('[SAVED] deployment.json');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

