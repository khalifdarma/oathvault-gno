import 'dotenv/config';
import { GnoJSONRPCProvider } from '@gnolang/gno-js-client';

const RPC = process.env.GNO_RPC_URL || 'https://rpc.latest.testnets.gno.land';

async function main() {
  const provider = await GnoJSONRPCProvider.create(RPC);
  const addrs = [
    ['DEPLOYER  ', process.env.DEPLOYER_ADDRESS],
    ['CONTRACTOR', process.env.CONTRACTOR_ADDRESS],
    ['ARBITER   ', process.env.ARBITER_ADDRESS],
  ];
  for (const [label, addr] of addrs) {
    if (!addr) continue;
    try {
      const bal = await provider.getBalance(addr, 'ugnot');
      console.log(`${label} ${addr}: ${bal} ugnot (${(Number(bal) / 1e6).toFixed(6)} GNOT)`);
    } catch (e) {
      console.log(`${label} ${addr}: 0 ugnot (${e.message})`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

