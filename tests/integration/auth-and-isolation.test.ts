import { describe, expect, it } from "vitest";
import { createTestD1 } from "../helpers/mock-d1";
import {
  changeUserPassword,
  confirmPasswordReset,
  createLocalResetToken,
  getSessionContext,
  loginUser,
  logoutSession,
  registerUser,
  updateUserProfile,
} from "@/src/modules/auth/service";
import {
  createAccount,
  getAccountById,
  listAccounts,
  transferBetweenAccounts,
} from "@/src/modules/accounts/repository";
import { createTransaction, listCategories } from "@/src/modules/transactions/repository";
import { createDebt, recordDebtPayment } from "@/src/modules/debts/repository";

describe("Multi-user auth lifecycle and strict tenant isolation", () => {
  it("registers user with seeded categories, authenticates, changes password, and resets with single-use token", async () => {
    const d1 = createTestD1();

    const reg = await registerUser(d1, {
      email: "andi@finrest.test",
      password: "PasswordKuat123",
      displayName: "Andi Pratama",
    });
    expect(reg.user.email).toBe("andi@finrest.test");

    const cats = await listCategories(d1, reg.user.id);
    expect(cats.length).toBeGreaterThanOrEqual(15);

    const sess1 = await getSessionContext(d1, reg.sessionToken);
    expect(sess1?.user.id).toBe(reg.user.id);

    const secondLogin = await loginUser(d1, {
      email: "andi@finrest.test",
      password: "PasswordKuat123",
    });

    await updateUserProfile(d1, reg.user.id, {
      displayName: "Andi P.",
      paydayDate: 28,
      dependentStatus: "married_with_children",
      emergencyMonthsTarget: 12,
      privacyModeDefault: true,
    });

    await changeUserPassword(d1, reg.user.id, sess1!.sessionId, {
      currentPassword: "PasswordKuat123",
      newPassword: "PasswordBaru456",
    });

    // Changing password must revoke other device sessions while keeping current session active.
    expect(await getSessionContext(d1, reg.sessionToken)).not.toBeNull();
    expect(await getSessionContext(d1, secondLogin.sessionToken)).toBeNull();

    await logoutSession(d1, reg.sessionToken);
    expect(await getSessionContext(d1, reg.sessionToken)).toBeNull();

    const reset = await createLocalResetToken(d1, "andi@finrest.test");
    expect(reset.resetToken).toBeTruthy();

    await confirmPasswordReset(d1, reset.resetToken!, "ResetBerhasil789");

    // Reusing a spent reset token must fail.
    await expect(
      confirmPasswordReset(d1, reset.resetToken!, "CobaLagi999")
    ).rejects.toThrow();

    const loginAfterReset = await loginUser(d1, {
      email: "andi@finrest.test",
      password: "ResetBerhasil789",
    });
    expect(loginAfterReset.user.displayName).toBe("Andi P.");
    expect(loginAfterReset.user.privacyModeDefault).toBe(true);
  });

  it("blocks cross-tenant access (IDOR) between independent users", async () => {
    const d1 = createTestD1();
    const userA = await registerUser(d1, {
      email: "usera@finrest.test",
      password: "UserAPass123",
      displayName: "User A",
    });
    const userB = await registerUser(d1, {
      email: "userb@finrest.test",
      password: "UserBPass123",
      displayName: "User B",
    });

    const accA = await createAccount(d1, userA.user.id, {
      name: "BCA User A",
      bankName: "BCA",
      accountNumber: "1111222233",
      accountHolder: "User A",
      role: "operational",
      initialBalance: 5_000_000,
      color: "#065F46",
    });
    const accB = await createAccount(d1, userB.user.id, {
      name: "Mandiri User B",
      bankName: "Mandiri",
      accountNumber: "9999888877",
      accountHolder: "User B",
      role: "operational",
      initialBalance: 3_000_000,
      color: "#047857",
    });

    const debtA = await createDebt(d1, userA.user.id, {
      name: "KTA User A",
      creditor: "Bank X",
      debtType: "kta",
      principalAmount: 10_000_000,
      remainingAmount: 10_000_000,
      annualInterestRate: 15,
      interestType: "effective",
      minimumPayment: 1_000_000,
      dueDay: 15,
      defaultSourceAccountId: accA.id,
      paymentBankName: "Bank X",
      paymentAccountNumber: "777000111",
      customPriority: 1,
    });

    expect(await listAccounts(d1, userB.user.id)).toHaveLength(1);
    expect(await getAccountById(d1, userB.user.id, accA.id)).toBeNull();

    await expect(
      transferBetweenAccounts(d1, userB.user.id, {
        fromAccountId: accB.id,
        toAccountId: accA.id,
        amount: 500_000,
        adminFee: 0,
        date: "2026-12-07",
        note: "Cross tenant attempt",
      })
    ).rejects.toThrow();

    await expect(
      createTransaction(d1, userB.user.id, {
        type: "expense",
        amount: 100_000,
        adminFee: 0,
        interestAmount: 0,
        date: "2026-12-07",
        accountId: accA.id,
        note: "Should fail",
        tags: [],
      })
    ).rejects.toThrow();

    await expect(
      recordDebtPayment(d1, userB.user.id, debtA.id, {
        sourceAccountId: accB.id,
        amount: 500_000,
        interestAmount: 0,
        adminFee: 0,
        date: "2026-12-07",
        note: "IDOR debt pay",
      })
    ).rejects.toThrow();
  });
});
