import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  paydayDate: integer("payday_date").notNull().default(25),
  dependentStatus: text("dependent_status").notNull().default("single_no_dependents"),
  emergencyMonthsTarget: integer("emergency_months_target").notNull().default(6),
  privacyModeDefault: integer("privacy_mode_default").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    userAgent: text("user_agent"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_sessions_user").on(table.userId)]
);

export const passwordResetTokens = sqliteTable(
  "password_reset_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_reset_tokens_user").on(table.userId)]
);

export const loginAttempts = sqliteTable("login_attempts", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: text("locked_until"),
  updatedAt: text("updated_at").notNull(),
});

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    bankName: text("bank_name").notNull(),
    accountNumber: text("account_number").notNull().default(""),
    accountHolder: text("account_holder").notNull().default(""),
    role: text("role").notNull().default("operational"),
    initialBalance: integer("initial_balance").notNull().default(0),
    currentBalance: integer("current_balance").notNull().default(0),
    color: text("color").notNull().default("#065F46"),
    isArchived: integer("is_archived").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_accounts_user_archived").on(table.userId, table.isArchived)]
);

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull(),
    isEssential: integer("is_essential").notNull().default(0),
    color: text("color").notNull().default("#023E8A"),
    isDefault: integer("is_default").notNull().default(0),
    parentId: text("parent_id"),
    groupName: text("group_name").notNull().default("OTHERS"),
    icon: text("icon").notNull().default(""),
    isFavorite: integer("is_favorite").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_categories_user_type").on(table.userId, table.type),
    index("idx_categories_user_parent").on(table.userId, table.parentId),
  ]
);

export const debts = sqliteTable(
  "debts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    creditor: text("creditor").notNull(),
    debtType: text("debt_type").notNull().default("other"),
    principalAmount: integer("principal_amount").notNull(),
    remainingAmount: integer("remaining_amount").notNull(),
    annualInterestRate: real("annual_interest_rate").notNull().default(0),
    interestType: text("interest_type").notNull().default("effective"),
    minimumPayment: integer("minimum_payment").notNull(),
    dueDay: integer("due_day").notNull().default(1),
    defaultSourceAccountId: text("default_source_account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    paymentBankName: text("payment_bank_name").notNull().default(""),
    paymentAccountNumber: text("payment_account_number").notNull().default(""),
    customPriority: integer("custom_priority").notNull().default(99),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_debts_user_status").on(table.userId, table.status)]
);

export const savingsGoals = sqliteTable(
  "savings_goals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    goalType: text("goal_type").notNull().default("general"),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    targetAmount: integer("target_amount").notNull(),
    targetDate: text("target_date"),
    allocationMode: text("allocation_mode").notNull().default("fixed"),
    allocationValue: integer("allocation_value").notNull().default(0),
    priority: text("priority").notNull().default("medium"),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    // Enforces strict 1-to-1 mapping: one dedicated account per active savings goal.
    uniqueIndex("idx_savings_goals_active_account")
      .on(table.userId, table.accountId)
      .where(sql`${table.status} = 'active'`),
    index("idx_savings_goals_user_status").on(table.userId, table.status),
  ]
);

export const recurringRules = sqliteTable(
  "recurring_rules",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    type: text("type").notNull(),
    amount: integer("amount").notNull(),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    frequency: text("frequency").notNull().default("monthly"),
    nextRunDate: text("next_run_date").notNull(),
    autoPost: integer("auto_post").notNull().default(0),
    isActive: integer("is_active").notNull().default(1),
    note: text("note").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_recurring_user_next").on(table.userId, table.isActive, table.nextRunDate)]
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    amount: integer("amount").notNull(),
    adminFee: integer("admin_fee").notNull().default(0),
    interestAmount: integer("interest_amount").notNull().default(0),
    date: text("date").notNull(),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    destinationAccountId: text("destination_account_id").references(() => accounts.id, {
      onDelete: "restrict",
    }),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    debtId: text("debt_id").references(() => debts.id, {
      onDelete: "set null",
    }),
    savingsGoalId: text("savings_goal_id").references(() => savingsGoals.id, {
      onDelete: "set null",
    }),
    recurringId: text("recurring_id").references(() => recurringRules.id, {
      onDelete: "set null",
    }),
    note: text("note").notNull().default(""),
    tagsJson: text("tags_json").notNull().default("[]"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_transactions_user_date").on(table.userId, table.date),
    index("idx_transactions_user_account").on(table.userId, table.accountId),
  ]
);

export const budgets = sqliteTable(
  "budgets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    limitAmount: integer("limit_amount").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_budgets_user_cat_month").on(table.userId, table.categoryId, table.month),
  ]
);

export const paydayChecklists = sqliteTable(
  "payday_checklists",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    sourceAccountId: text("source_account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    incomeAmount: integer("income_amount").notNull(),
    surplusAmount: integer("surplus_amount").notNull(),
    phase: integer("phase").notNull(),
    strategySnapshotJson: text("strategy_snapshot_json").notNull().default("{}"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_payday_checklists_user_month").on(table.userId, table.month)]
);

export const paydayChecklistItems = sqliteTable(
  "payday_checklist_items",
  {
    id: text("id").primaryKey(),
    checklistId: text("checklist_id")
      .notNull()
      .references(() => paydayChecklists.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("item_type").notNull(),
    title: text("title").notNull(),
    bankName: text("bank_name").notNull().default(""),
    accountNumber: text("account_number").notNull().default(""),
    amount: integer("amount").notNull(),
    debtId: text("debt_id").references(() => debts.id, { onDelete: "set null" }),
    savingsGoalId: text("savings_goal_id").references(() => savingsGoals.id, {
      onDelete: "set null",
    }),
    destinationAccountId: text("destination_account_id").references(() => accounts.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("pending"),
    transactionId: text("transaction_id").references(() => transactions.id, {
      onDelete: "set null",
    }),
    completedAt: text("completed_at"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_payday_items_checklist").on(table.checklistId, table.sortOrder)]
);
