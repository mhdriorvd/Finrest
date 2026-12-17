import { z } from "zod";

/** What is in a backup file. The browser checks a chosen file with it, and the server again. */
export const backupPayloadSchema = z.object({
  schema_version: z.literal(1),
  exported_at: z.string().refine((at) => !Number.isNaN(Date.parse(at))),
  profile: z.object({
    displayName: z.string().min(1),
    paydayDate: z.number().int().min(1).max(31),
    dependentStatus: z.string(),
    emergencyMonthsTarget: z.number().int().min(1).max(24),
    privacyModeDefault: z.boolean(),
  }),
  accounts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      bank_name: z.string(),
      account_number: z.string(),
      account_holder: z.string(),
      role: z.string(),
      initial_balance: z.number().int(),
      current_balance: z.number().int(),
      color: z.string(),
      is_archived: z.number().int(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.enum(["income", "expense"]),
      is_essential: z.number().int(),
      color: z.string(),
      is_default: z.number().int(),
      parent_id: z.string().nullable().optional(),
      group_name: z.string().optional(),
      icon: z.string().optional(),
      is_favorite: z.number().int().optional(),
      sort_order: z.number().int().optional(),
      created_at: z.string(),
    })
  ),
  debts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      creditor: z.string(),
      debt_type: z.string(),
      principal_amount: z.number().int(),
      remaining_amount: z.number().int(),
      annual_interest_rate: z.number(),
      interest_type: z.string(),
      minimum_payment: z.number().int(),
      due_day: z.number().int(),
      default_source_account_id: z.string().nullable(),
      payment_bank_name: z.string(),
      payment_account_number: z.string(),
      custom_priority: z.number().int(),
      status: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  savings_goals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      goal_type: z.string(),
      account_id: z.string(),
      target_amount: z.number().int(),
      target_date: z.string().nullable(),
      allocation_mode: z.string(),
      allocation_value: z.number().int(),
      priority: z.string(),
      status: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  recurring_rules: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      type: z.string(),
      amount: z.number().int(),
      account_id: z.string(),
      category_id: z.string().nullable(),
      frequency: z.string(),
      next_run_date: z.string(),
      auto_post: z.number().int(),
      is_active: z.number().int(),
      note: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  budgets: z.array(
    z.object({
      id: z.string(),
      category_id: z.string(),
      month: z.string(),
      limit_amount: z.number().int(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  transactions: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      amount: z.number().int(),
      admin_fee: z.number().int(),
      interest_amount: z.number().int(),
      date: z.string(),
      account_id: z.string(),
      destination_account_id: z.string().nullable(),
      category_id: z.string().nullable(),
      debt_id: z.string().nullable(),
      savings_goal_id: z.string().nullable(),
      recurring_id: z.string().nullable(),
      note: z.string(),
      tags_json: z.string(),
      created_at: z.string(),
      updated_at: z.string(),
    })
  ),
  // Backups from before December 2026 do not have these two.
  payday_checklists: z
    .array(
      z.object({
        id: z.string(),
        month: z.string(),
        source_account_id: z.string(),
        income_amount: z.number().int(),
        surplus_amount: z.number().int(),
        phase: z.number().int(),
        strategy_snapshot_json: z.string(),
        created_at: z.string(),
        updated_at: z.string(),
      })
    )
    .default([]),
  payday_checklist_items: z
    .array(
      z.object({
        id: z.string(),
        checklist_id: z.string(),
        item_type: z.string(),
        title: z.string(),
        bank_name: z.string(),
        account_number: z.string(),
        amount: z.number().int(),
        debt_id: z.string().nullable(),
        savings_goal_id: z.string().nullable(),
        destination_account_id: z.string().nullable(),
        status: z.string(),
        transaction_id: z.string().nullable(),
        completed_at: z.string().nullable(),
        sort_order: z.number().int(),
      })
    )
    .default([]),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;

/** What a file that fails this check is answered with: which field is wrong helps nobody. */
export const DAMAGED_BACKUP = "This backup file is damaged or not complete.";
