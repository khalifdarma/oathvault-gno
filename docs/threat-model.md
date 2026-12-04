# OathVault Threat Model & Invariant Specification

This document describes the accounting invariants, trust boundaries, and failure-mode controls enforced by `gno.land/p/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathmath` and `gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault` on Gno.land (`onyx-1`).

## 1. Roles and Separation of Duties

Every escrow binds three strictly distinct Gno.land addresses validated at `CreateEscrow`:

- **Buyer (`cur.Previous().Address()`):** Funds the exact `ugnot` sum of all milestones via `unsafe.OriginSend()`, approves milestone payouts (`ReleaseMilestone`), may freeze an active contract (`RaiseDispute`), and may reclaim remaining funds after `DeadlineHeight` (`ClaimTimeoutRefund`).
- **Contractor:** Commits immutable deliverable URLs and optional 64-hex SHA-256 artifact digests (`SubmitDeliverable`) and may freeze an active contract for neutral arbitration (`RaiseDispute`).
- **Neutral Arbiter:** Cannot hold the Buyer or Contractor role (`buyer != contractor && buyer != arbiter && contractor != arbiter`). May only act once an escrow enters `DISPUTED`, splitting remaining locked funds via `ResolveDispute(escrowID, contractorBps, ruling)`.

## 2. Core Accounting Invariants

1. **1:1 Vault Solvency:**
   `banker.NewReadonlyBanker().GetCoin(chain.PackageAddress(realmPkgPath), "ugnot") >= totalDeposited - totalReleased - totalRefunded`
   Every call to `Render("")` and `Render("api/state.json")` computes and exposes this live check directly from chain state.
2. **Exact Deposit Matching:**
   `CreateEscrow` reads `unsafe.OriginSend()` and rejects multi-denom coins, zero coins, underpayments, or overpayments. Non-payable entrypoints (`SubmitDeliverable`, `ReleaseMilestone`, `RaiseDispute`, `ResolveDispute`, `ClaimTimeoutRefund`) assert `len(unsafe.OriginSend()) == 0` so callers cannot accidentally lock stray coins inside the realm.
3. **Zero-Dust Basis-Point Split Conservation:**
   `oathmath.ComputeSplit(remaining, contractorBps)` multiplies with 128-bit `math/bits.Mul64` and divides with `bits.Div64`, then sets `toBuyer = remaining - toContractor`. For every `remaining >= 0` and `0 <= contractorBps <= 10000`, `toContractor + toBuyer == remaining` holds with zero stranded micro-GNOT and zero int64 overflow.
4. **Checks-Effects-Interactions (CEI):**
   In `ReleaseMilestone`, `ResolveDispute`, and `ClaimTimeoutRefund`, all milestone statuses, escrow totals, global liabilities, and audit events are committed in realm state before calling `banker.NewBanker(banker.BankerTypeRealmSend, cur).SendCoins(...)`.
5. **Cross-Realm Caller Isolation:**
   Every state-mutating entrypoint checks `cur.Previous().IsUserCall()`, blocking intermediate realms from spoofing `OriginSend()` or hijacking funds already escrowed by other users.
6. **Dispute Freeze Precedence Over Timeout:**
   `ClaimTimeoutRefund` requires `e.Status == StatusActive`. Once either party calls `RaiseDispute`, the escrow moves to `DISPUTED` and stays frozen until the neutral arbiter issues a final ruling, preventing a buyer from stalling until deadline to avoid paying delivered work.
