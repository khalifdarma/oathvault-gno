# OathVault

**Milestone-gated native `ugnot` escrow on Gno.land (`onyx-1`) with on-chain SHA-256 deliverable proofs, zero-dust basis-point arbiter splits, block-height timeout refunds, and real-time solvency verification.**

[![Network](https://img.shields.io/badge/Gno.land-onyx--1%20live-14532d)](https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155.svg)](./LICENSE)

![OathVault Live Companion Cockpit](./docs/screenshots/cover-banner.png)

---

## Live Deployments (`onyx-1`)

| Component | Live Link / Path |
| --- | --- |
| **Live Realm (`gnoweb`)** | https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault |
| **Live JSON State API** | https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault:api/state.json |
| **Arbiter Docket Route** | https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault:arbiter |
| **Reusable Pure Gno Package** | https://onyx.testnets.gno.land/p/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathmath |
| **Live Companion Web Cockpit** | https://khalifdarma.github.io/oathvault-gno/ |
| **Vault Address (Derived)** | `g1xtmc3h67td59e68x5n5zyllkmkmtn4h0tgyaq3` |
| **Demo Video** | *(added once YouTube upload completes)* |

---

## What OathVault Solves

Simple on-chain invoice contracts settle in a single transfer with no partial milestones, no verifiable proof of work, no dispute resolution, and no protection against abandoned deliveries.

OathVault splits Gno.land work agreements into a composable two-layer architecture:

1. **Pure Gno Package (`packages/oathmath` -> `gno.land/p/.../oathmath`)**
   - `ComputeSplit(remaining, contractorBps)`: 128-bit overflow-free `math/bits` basis-point split guaranteeing `toContractor + toBuyer == remaining` (zero stranded dust).
   - `ParseMilestoneSpecs(raw)`: Validates 1 to 6 pipe-delimited `"Title:ugnotAmount"` tranches with int64 overflow guards.
   - `ValidateSHA256`, `FormatGNOT`, `ProgressBar`, and RFC 8259 `EscapeJSON`.
   - Reusable by any other Gno.land DAO, grant treasury, or freelance realm.

2. **Stateful Escrow Realm (`realm/oathvault` -> `gno.land/r/.../oathvault`)**
   - **Multi-Tranche Native `ugnot` Escrow:** Locks exact `unsafe.OriginSend()` funding across up to 6 milestones.
   - **On-Chain SHA-256 Deliverable Proofs:** Contractors commit proof URLs, 64-hex SHA-256 artifact digests, and delivery notes per milestone.
   - **Neutral Arbiter Dispute Resolution:** Buyer or contractor can freeze an active escrow (`RaiseDispute`). Only the designated neutral arbiter can split remaining funds via `ResolveDispute(escrowID, contractorBps, ruling)`.
   - **Trustless Block-Height Timeout Refund:** If an active escrow passes `DeadlineHeight` without completion or dispute, the buyer can reclaim all unreleased `ugnot` via `ClaimTimeoutRefund`.
   - **Live On-Chain Solvency Proof:** `VaultBalance()` reads `banker.NewReadonlyBanker().GetCoin(chain.PackageAddress(realmPkgPath), "ugnot")` and compares it live against `TotalLocked()`.
   - **Multi-Route `gnoweb` Interface (`mux/v0` + `txlink/v0`):** Serves `/`, `:active`, `:disputed`, `:settled`, `:arbiter`, `:escrow/{id}`, and `:api/state.json`.

3. **Zero-Backend Companion Web Cockpit (`web/`)**
   - Queries live `onyx-1` JSON-RPC directly from the browser (`vm/qrender` + independent `bank/balances` cross-check).
   - Supports **Adena Wallet (`window.adena`)** direct signing, one-click `gnoweb` `txlink` links, and a copyable `gnokey maketx call` CLI generator.
   - Includes a live **Zero-Dust Arbiter Split Simulator** mirroring `oathmath.ComputeSplit`.
   - Verified 20/20 WCAG AA contrast across Light and Dark modes (see [web/DESIGN.md](./web/DESIGN.md)).

---

## Live On-Chain Verification Proof (`onyx-1`)

All 5 escrow lifecycle states have been executed live on `onyx-1` across 18 committed transactions (full log in [live-txs.json](./live-txs.json)):

| Escrow | Lifecycle State Proven | Key On-Chain Proof |
| --- | --- | --- |
| **#1 Onyx Indexer & Telemetry Pipeline** | `ACTIVE` | Funded `4.0 GNOT`; M0 proof + release (`1.2 GNOT` paid); M1 SHA-256 proof submitted awaiting release (`2.8 GNOT` locked). |
| **#2 Cross-Realm Treasury Security Review** | `RESOLVED` | Funded `3.000001 GNOT` (odd ugnot); Buyer disputed; Arbiter ruled `7000 bps` -> `2.100000 GNOT` contractor + `0.900001 GNOT` buyer refund (**0 dust**). |
| **#3 Adena Mobile Signer Adapter** | `DISPUTED` | Funded `2.5 GNOT`; M0 proof committed; frozen live on `:arbiter` docket for judge inspection. |
| **#4 gnoweb Markdown Table Kit** | `COMPLETED` | Funded `1.5 GNOT`; M0 proof committed and released -> auto-transitioned to `COMPLETED`. |
| **#5 Timeout Safeguard Verification Sprint** | `REFUNDED` | Funded `1.0 GNOT` with 10-block deadline (`#1623736` -> `#1623746`); buyer executed live `ClaimTimeoutRefund` at `#1623748`. |

**Verified Live Vault Accounting at `#1623748`:**
- `totalDeposited`: `12,000,001 ugnot` (`12.000001 GNOT`)
- `totalReleased`: `4,800,000 ugnot` (`4.800000 GNOT`)
- `totalRefunded`: `1,900,001 ugnot` (`1.900001 GNOT`)
- `totalLocked`: `5,300,000 ugnot` (`5.300000 GNOT`)
- `vaultBalance`: `5,300,000 ugnot` (`5.300000 GNOT`) -> **`solvent: true` (exact 1:1 backing)**

### Core Deployment & Lifecycle Transactions

- Deploy `p/.../oathmath`: `6F952A6FC4807114C1712C57C8990889E051FC183223A5DDA71C2B00DCD91466` (block `1623677`)
- Deploy `r/.../oathvault`: `6C679F2880135E04F4B8FC92BBCB3176A03587348B3B8C1B4A80D36EEE92E200` (block `1623684`)
- Escrow #1 Release Milestone (`1.2 GNOT`): `2FAE692948629D53BAFCAE3F5AB8285F25DF2505AE11C145C53919FEB0F7761F` (block `1623724`)
- Escrow #2 Zero-Dust Arbiter Split (`7000 bps`): `6EC381C53E200FFC1872CEAE1E3A01943AE8117F85A904F85590703D834A7301` (block `1623729`)
- Escrow #5 Live Timeout Refund (`1.0 GNOT`): `3414F8FE84A9F5CD597C68285DEFCBDE9A5CCAA671642B3F042F30F0A7426B68` (block `1623748`)

---

## Try It in 60 Seconds (For Judges)

### Option A: Inspect Live `gnoweb` Directly
1. Open the live ledger: https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault
2. Click **Inspect** on Escrow `#1` (active with SHA-256 proofs), `#2` (70/30 settled ruling), or open **Arbiter Docket** (`:arbiter`) to view live disputed Escrow `#3`.
3. Click **`+ New Escrow (txlink)`** or any action link to test interactive `gnoweb` transaction links directly.

### Option B: Use the Live Companion Web Cockpit
1. Open https://khalifdarma.github.io/oathvault-gno/
2. Verify the top **On-Chain Solvency** bar matches `onyx-1` RPC (`Vault Bank Cross-Check: MATCHES REALM`).
3. Switch to **Create Escrow & Split Simulator** to build a custom milestone contract and execute via **Adena Wallet**, **`gnoweb` txlink**, or copied **`gnokey`** command.

### Option C: Run via `gnokey` CLI
```bash
gnokey maketx call <your-key> \
  --pkgpath "gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault" \
  --func "CreateEscrow" \
  --args "g1n07dt3kr7d6k6rucyrvcukcl0m46jtevt8tqcr" \
  --args "g1xzwyzev3mnrepjcy77fcgnz29290a96y2zhdxu" \
  --args "Audit Sprint" \
  --args "Two-milestone audit contract" \
  --args "50000" \
  --args "Threat Model:1000000|Final Report:2000000" \
  --send "3000000ugnot" \
  --gas-fee 1000000ugnot \
  --gas-wanted 30000000 \
  --broadcast \
  --chainid onyx-1 \
  --remote https://rpc.latest.testnets.gno.land
```

---

## Screenshots

| Live `gnoweb` Ledger (`onyx-1`) | Companion Web Cockpit (Light Mode) |
| --- | --- |
| ![gnoweb live](./docs/screenshots/01-gnoweb-live.png) | ![cockpit light](./docs/screenshots/03-cockpit-light.png) |

| Zero-Dust Arbiter Ruling (Dark Mode) | Create Escrow & Split Simulator |
| --- | --- |
| ![cockpit dark](./docs/screenshots/04-cockpit-dark-resolved.png) | ![builder simulator](./docs/screenshots/06-builder-simulator.png) |

---

## Repository Layout

```text
oathvault-gno/
├── packages/oathmath/        # Pure reusable Gno math, parser, and formatting package + tests
├── realm/oathvault/          # Stateful Gno escrow realm, mux/txlink gnoweb Render + tests
├── web/                      # Companion React + TypeScript live RPC cockpit (GitHub Pages)
├── scripts/                  # @gnolang/gno-js-client deploy, balance check, and live seed scripts
├── docs/threat-model.md      # Security model and accounting invariants
├── deployment.json           # Live onyx-1 deployment manifest
└── live-txs.json             # Complete list of 18 live onyx-1 transaction hashes
```

## Running Tests and Local Development

```bash
# Run Gno unit tests (with gno CLI installed)
gno test -v ./packages/oathmath/...
gno test -v ./realm/oathvault/...

# Run companion Web Cockpit locally against live onyx-1 RPC
cd web
npm install
npm run dev
```

## Security Controls

See [docs/threat-model.md](./docs/threat-model.md) for the complete specification of direct-user-call guards (`cur.Previous().IsUserCall()`), CEI ordering, exact `OriginSend()` enforcement, zero-dust basis-point arithmetic, and dispute-freeze precedence.
