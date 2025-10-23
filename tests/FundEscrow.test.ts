import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV, listCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_AMOUNT = 101;
const ERR_FESTIVAL_NOT_FOUND = 102;
const ERR_ALREADY_LOCKED = 103;
const ERR_NOT_LOCKED = 104;
const ERR_INVALID_SIGNER = 105;
const ERR_INSUFFICIENT_SIGNATURES = 107;
const ERR_FUNDS_LOCKED = 108;

interface Escrow {
  festivalId: number;
  totalFunds: number;
  locked: boolean;
  signers: string[];
  signaturesRequired: number;
}

interface Contribution {
  amount: number;
  tier: string;
  timestamp: number;
}

interface Withdrawal {
  amount: number;
  recipient: string;
  approved: boolean;
  signatures: string[];
  timestamp: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class FundEscrowMock {
  state: {
    minSignatures: number;
    authorityContract: string | null;
    festivals: Map<number, { name: string; organizer: string; status: boolean }>;
    escrowAccounts: Map<number, Escrow>;
    contributions: Map<string, Contribution>;
    withdrawals: Map<string, Withdrawal>;
  } = {
    minSignatures: 2,
    authorityContract: null,
    festivals: new Map(),
    escrowAccounts: new Map(),
    contributions: new Map(),
    withdrawals: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];

  reset() {
    this.state = {
      minSignatures: 2,
      authorityContract: null,
      festivals: new Map(),
      escrowAccounts: new Map(),
      contributions: new Map(),
      withdrawals: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.authorityContract !== null) return { ok: false, value: false };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMinSignatures(newMin: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (newMin <= 0 || newMin > 10) return { ok: false, value: false };
    this.state.minSignatures = newMin;
    return { ok: true, value: true };
  }

  createEscrow(festivalId: number, signers: string[], signaturesRequired: number): Result<boolean> {
    if (!this.state.festivals.has(festivalId)) return { ok: false, value: false };
    if (this.state.escrowAccounts.has(festivalId)) return { ok: false, value: false };
    if (signaturesRequired <= 0 || signaturesRequired > signers.length || signers.length > 10) {
      return { ok: false, value: false };
    }
    this.state.escrowAccounts.set(festivalId, {
      festivalId,
      totalFunds: 0,
      locked: false,
      signers,
      signaturesRequired,
    });
    return { ok: true, value: true };
  }

  depositFunds(festivalId: number, amount: number, tier: string): Result<boolean> {
    if (!this.state.festivals.has(festivalId)) return { ok: false, value: false };
    if (amount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    const escrow = this.state.escrowAccounts.get(festivalId);
    if (!escrow) return { ok: false, value: false };
    if (escrow.locked) return { ok: false, value: false };
    this.stxTransfers.push({ amount, from: this.caller, to: "contract" });
    this.state.contributions.set(`${festivalId}-${this.caller}`, { amount, tier, timestamp: this.blockHeight });
    this.state.escrowAccounts.set(festivalId, { ...escrow, totalFunds: escrow.totalFunds + amount });
    return { ok: true, value: true };
  }

  lockEscrow(festivalId: number): Result<boolean> {
    const escrow = this.state.escrowAccounts.get(festivalId);
    if (!escrow) return { ok: false, value: false };
    if (escrow.locked) return { ok: false, value: false };
    if (escrow.totalFunds <= 0) return { ok: false, value: false };
    this.state.escrowAccounts.set(festivalId, { ...escrow, locked: true });
    return { ok: true, value: true };
  }

  signWithdrawal(festivalId: number, milestoneId: number, amount: number, recipient: string): Result<boolean> {
    const escrow = this.state.escrowAccounts.get(festivalId);
    if (!escrow) return { ok: false, value: false };
    if (!this.state.festivals.has(festivalId)) return { ok: false, value: false };
    if (!escrow.locked) return { ok: false, value: false };
    if (amount <= 0 || amount > escrow.totalFunds) return { ok: false, value: false };
    if (!escrow.signers.includes(this.caller)) return { ok: false, value: false };
    const key = `${festivalId}-${milestoneId}`;
    const withdrawal = this.state.withdrawals.get(key) || {
      amount,
      recipient,
      approved: false,
      signatures: [],
      timestamp: this.blockHeight,
    };
    if (withdrawal.approved) return { ok: false, value: false };
    if (withdrawal.signatures.includes(this.caller)) return { ok: false, value: false };
    const newSignatures = [...withdrawal.signatures, this.caller].slice(0, 10);
    this.state.withdrawals.set(key, { ...withdrawal, signatures: newSignatures, amount, recipient });
    if (newSignatures.length >= escrow.signaturesRequired) {
      this.state.withdrawals.set(key, { ...withdrawal, approved: true, signatures: newSignatures, timestamp: this.blockHeight });
      this.stxTransfers.push({ amount, from: "contract", to: recipient });
      this.state.escrowAccounts.set(festivalId, { ...escrow, totalFunds: escrow.totalFunds - amount });
    }
    return { ok: true, value: true };
  }

  getEscrow(festivalId: number): Escrow | null {
    return this.state.escrowAccounts.get(festivalId) || null;
  }

  getContribution(festivalId: number, sponsor: string): Contribution | null {
    return this.state.contributions.get(`${festivalId}-${sponsor}`) || null;
  }

  getWithdrawal(festivalId: number, milestoneId: number): Withdrawal | null {
    return this.state.withdrawals.get(`${festivalId}-${milestoneId}`) || null;
  }
}

describe("FundEscrow", () => {
  let contract: FundEscrowMock;

  beforeEach(() => {
    contract = new FundEscrowMock();
    contract.reset();
    contract.state.festivals.set(1, { name: "TestFest", organizer: "ST1TEST", status: true });
  });

  it("creates escrow successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    expect(result.ok).toBe(true);
    const escrow = contract.getEscrow(1);
    expect(escrow?.festivalId).toBe(1);
    expect(escrow?.signers).toEqual(["ST1TEST", "ST2TEST"]);
    expect(escrow?.signaturesRequired).toBe(2);
  });

  it("rejects escrow creation for non-existent festival", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createEscrow(999, ["ST1TEST", "ST2TEST"], 2);
    expect(result.ok).toBe(false);
  });

  it("deposits funds successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    const result = contract.depositFunds(1, 1000, "Gold");
    expect(result.ok).toBe(true);
    const contribution = contract.getContribution(1, "ST1TEST");
    expect(contribution?.amount).toBe(1000);
    expect(contribution?.tier).toBe("Gold");
    const escrow = contract.getEscrow(1);
    expect(escrow?.totalFunds).toBe(1000);
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "contract" }]);
  });

  it("rejects deposit with invalid amount", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    const result = contract.depositFunds(1, 0, "Gold");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_AMOUNT);
  });

  it("locks escrow successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    contract.depositFunds(1, 1000, "Gold");
    const result = contract.lockEscrow(1);
    expect(result.ok).toBe(true);
    const escrow = contract.getEscrow(1);
    expect(escrow?.locked).toBe(true);
  });

  it("rejects lock for empty escrow", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    const result = contract.lockEscrow(1);
    expect(result.ok).toBe(false);
  });

  it("signs and approves withdrawal successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    contract.depositFunds(1, 1000, "Gold");
    contract.lockEscrow(1);
    contract.signWithdrawal(1, 1, 500, "ST3RECIPIENT");
    contract.caller = "ST2TEST";
    const result = contract.signWithdrawal(1, 1, 500, "ST3RECIPIENT");
    expect(result.ok).toBe(true);
    const withdrawal = contract.getWithdrawal(1, 1);
    expect(withdrawal?.approved).toBe(true);
    expect(withdrawal?.signatures).toEqual(["ST1TEST", "ST2TEST"]);
    expect(contract.stxTransfers).toContainEqual({ amount: 500, from: "contract", to: "ST3RECIPIENT" });
    const escrow = contract.getEscrow(1);
    expect(escrow?.totalFunds).toBe(500);
  });

  it("rejects withdrawal by non-signer", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createEscrow(1, ["ST1TEST", "ST2TEST"], 2);
    contract.depositFunds(1, 1000, "Gold");
    contract.lockEscrow(1);
    contract.caller = "ST3FAKE";
    const result = contract.signWithdrawal(1, 1, 500, "ST3RECIPIENT");
    expect(result.ok).toBe(false);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("sets min signatures successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMinSignatures(3);
    expect(result.ok).toBe(true);
    expect(contract.state.minSignatures).toBe(3);
  });
});