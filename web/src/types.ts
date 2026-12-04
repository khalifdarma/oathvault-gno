export interface Milestone {
  index: number;
  title: string;
  amount: number;
  status: 'PENDING' | 'SUBMITTED' | 'RELEASED' | 'SETTLED' | string;
  proofURI: string;
  artifactSHA256: string;
  deliveryNote: string;
  submittedHeight: number;
  releasedHeight: number;
}

export interface AuditEvent {
  height: number;
  actor: string;
  action: string;
  amount: number;
  note: string;
}

export interface Escrow {
  id: number;
  title: string;
  summary: string;
  buyer: string;
  contractor: string;
  arbiter: string;
  totalAmount: number;
  releasedAmount: number;
  refundedAmount: number;
  remainingAmount: number;
  createdHeight: number;
  deadlineHeight: number;
  status: 'ACTIVE' | 'DISPUTED' | 'COMPLETED' | 'RESOLVED' | 'REFUNDED' | string;
  disputeReason: string;
  disputeRaisedBy: string;
  rulingNote: string;
  rulingContractorBps: number;
  milestones: Milestone[];
  events: AuditEvent[];
}

export interface VaultState {
  realmPath: string;
  vaultAddress: string;
  chainHeight: number;
  totalEscrows: number;
  activeCount: number;
  disputedCount: number;
  settledCount: number;
  totalDeposited: number;
  totalReleased: number;
  totalRefunded: number;
  totalLocked: number;
  vaultBalance: number;
  solvent: boolean;
  escrows: Escrow[];
  rpcBankBalance?: number;
  fetchedAt: string;
}

export interface AdenaAccount {
  address: string;
  coins: string;
  chainId: string;
}

export interface AdenaProvider {
  AddEstablish: (name: string) => Promise<{ status: string; message?: string }>;
  GetAccount: () => Promise<{ status: string; data?: AdenaAccount; message?: string }>;
  DoContract: (params: {
    messages: Array<{
      type: string;
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
      };
    }>;
    gasFee?: number;
    gasWanted?: number;
    memo?: string;
  }) => Promise<{ status: string; data?: { hash?: string }; message?: string }>;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}
