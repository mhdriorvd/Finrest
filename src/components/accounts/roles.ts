import type { AccountRecord, AccountRole } from "@/src/modules/accounts/repository";

export const ROLE_LABELS: Record<AccountRole, string> = {
  operational: "Everyday",
  ewallet: "E-wallet",
  cash: "Cash",
  debt_payment: "Debt payments",
  savings: "Savings",
  emergency: "Emergency fund",
  investment: "Investment",
};

/** Money put aside, apart from what is there to spend. */
export function isSavingsAccount(account: AccountRecord): boolean {
  return (
    account.linkedSavingsGoalId !== null ||
    account.role === "savings" ||
    account.role === "emergency" ||
    account.role === "investment"
  );
}
