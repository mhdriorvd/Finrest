import {
  generateRandomToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/src/lib/security/crypto";
import type { DependentStatus } from "@/src/lib/finance/savings-planner";
import { ensureCategoryColumns } from "@/src/modules/transactions/repository";
import { DEFAULT_USER_CATEGORIES } from "./defaults";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  paydayDate: number;
  dependentStatus: DependentStatus;
  emergencyMonthsTarget: number;
  privacyModeDefault: boolean;
  createdAt: string;
}

export interface SessionContext {
  sessionId: string;
  user: AuthUser;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const RESET_TOKEN_TTL_MS = 1000 * 60 * 30;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 1000 * 60 * 15;

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  password_salt: string;
  display_name: string;
  avatar_url?: string | null;
  payday_date: number;
  dependent_status: string;
  emergency_months_target: number;
  privacy_mode_default: number;
  created_at: string;
}

const avatarColumnChecked = new WeakSet<object>();

async function ensureAvatarColumn(d1: D1Database): Promise<void> {
  if (avatarColumnChecked.has(d1)) return;
  try {
    const info = await d1.prepare("PRAGMA table_info(users)").all<{ name: string }>();
    const hasCol = (info.results ?? []).some((col) => col.name === "avatar_url");
    if (!hasCol) {
      await d1.prepare("ALTER TABLE users ADD COLUMN avatar_url TEXT").run();
    }
    avatarColumnChecked.add(d1);
  } catch {
    // Ignore if concurrent migration already added the column.
    avatarColumnChecked.add(d1);
  }
}

function mapUserRow(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? null,
    paydayDate: Number(row.payday_date),
    dependentStatus: row.dependent_status as DependentStatus,
    emergencyMonthsTarget: Number(row.emergency_months_target),
    privacyModeDefault: Boolean(row.privacy_mode_default),
    createdAt: row.created_at,
  };
}

/** The starter categories every new user gets, as statements to run. */
export function defaultCategoryStatements(
  d1: D1Database,
  userId: string,
  nowIso: string
): D1PreparedStatement[] {
  const catStatements: D1PreparedStatement[] = [];
  let sortIdx = 0;
  for (const cat of DEFAULT_USER_CATEGORIES) {
    const parentId = crypto.randomUUID();
    sortIdx += 10;
    catStatements.push(
      d1
        .prepare(
          `INSERT INTO categories (
             id, user_id, name, type, is_essential, color, is_default,
             parent_id, group_name, icon, is_favorite, sort_order, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?, ?, ?)`
        )
        .bind(
          parentId,
          userId,
          cat.name,
          cat.type,
          cat.isEssential,
          cat.color,
          cat.groupName,
          cat.icon,
          cat.isFavorite ?? 0,
          sortIdx,
          nowIso
        )
    );
    if (cat.children && cat.children.length > 0) {
      let childIdx = 0;
      for (const child of cat.children) {
        childIdx += 1;
        catStatements.push(
          d1
            .prepare(
              `INSERT INTO categories (
                 id, user_id, name, type, is_essential, color, is_default,
                 parent_id, group_name, icon, is_favorite, sort_order, created_at
               ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              crypto.randomUUID(),
              userId,
              child.name,
              cat.type,
              cat.isEssential,
              cat.color,
              parentId,
              cat.groupName,
              child.icon,
              child.isFavorite ?? 0,
              childIdx,
              nowIso
            )
        );
      }
    }
  }
  return catStatements;
}

async function seedDefaultCategories(
  d1: D1Database,
  userId: string,
  nowIso: string
): Promise<void> {
  const catStatements = defaultCategoryStatements(d1, userId, nowIso);
  // Insert in chunks of 50 statements to stay well below D1 batch limits
  const CHUNK_SIZE = 50;
  for (let i = 0; i < catStatements.length; i += CHUNK_SIZE) {
    await d1.batch(catStatements.slice(i, i + CHUNK_SIZE));
  }
}

export async function registerUser(
  d1: D1Database,
  input: { email: string; password: string; displayName: string },
  userAgent = ""
): Promise<{ user: AuthUser; sessionToken: string; expiresAt: string }> {
  await ensureCategoryColumns(d1);
  const email = input.email.trim().toLowerCase();
  const existing = await d1
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: string }>();

  if (existing) {
    throw new AuthError("This email is already registered. Sign in instead.", 409);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const userId = crypto.randomUUID();
  const sessionId = crypto.randomUUID();
  const sessionToken = generateRandomToken(32);
  const [passwordDigest, tokenHash] = await Promise.all([
    hashPassword(input.password),
    sha256Hex(sessionToken),
  ]);

  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO users (
          id, email, password_hash, password_salt, display_name,
          payday_date, dependent_status, emergency_months_target, privacy_mode_default,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 25, 'single_no_dependents', 6, 0, ?, ?)`
      )
      .bind(
        userId,
        email,
        passwordDigest.hash,
        passwordDigest.salt,
        input.displayName.trim(),
        nowIso,
        nowIso
      ),
    d1
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(sessionId, userId, tokenHash, expiresAt, userAgent.slice(0, 240), nowIso),
  ];

  // Seed user + session first, then seed 2-level category hierarchy in safe chunks
  await d1.batch(statements);
  await seedDefaultCategories(d1, userId, nowIso);

  return {
    user: {
      id: userId,
      email,
      displayName: input.displayName.trim(),
      avatarUrl: null,
      paydayDate: 25,
      dependentStatus: "single_no_dependents",
      emergencyMonthsTarget: 6,
      privacyModeDefault: false,
      createdAt: nowIso,
    },
    sessionToken,
    expiresAt,
  };
}

export async function loginOrRegisterWithGoogle(
  d1: D1Database,
  input: { email: string; displayName: string; avatarUrl?: string | null },
  userAgent = ""
): Promise<{ user: AuthUser; sessionToken: string; expiresAt: string; isNewUser: boolean }> {
  await Promise.all([ensureAvatarColumn(d1), ensureCategoryColumns(d1)]);
  const email = input.email.trim().toLowerCase();
  const cleanName = input.displayName.trim() || email.split("@")[0] || "Finrest User";
  const cleanAvatar = input.avatarUrl?.trim() ? input.avatarUrl.trim() : null;

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const sessionId = crypto.randomUUID();
  const sessionToken = generateRandomToken(32);
  const tokenHash = await sha256Hex(sessionToken);

  const existing = await d1
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(email)
    .first<UserRow>();

  if (existing) {
    const batchStatements: D1PreparedStatement[] = [
      d1.prepare("DELETE FROM login_attempts WHERE key = ?").bind(email),
      d1
        .prepare(
          `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(sessionId, existing.id, tokenHash, expiresAt, userAgent.slice(0, 240), nowIso),
    ];

    let nextAvatar = existing.avatar_url ?? null;
    if (!nextAvatar && cleanAvatar) {
      nextAvatar = cleanAvatar;
      batchStatements.push(
        d1
          .prepare("UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?")
          .bind(cleanAvatar, nowIso, existing.id)
      );
    }

    await d1.batch(batchStatements);

    return {
      user: mapUserRow({ ...existing, avatar_url: nextAvatar }),
      sessionToken,
      expiresAt,
      isNewUser: false,
    };
  }

  const userId = crypto.randomUUID();
  const randomPassword = generateRandomToken(32);
  const passwordDigest = await hashPassword(randomPassword);

  await d1.batch([
    d1
      .prepare(
        `INSERT INTO users (
          id, email, password_hash, password_salt, display_name, avatar_url,
          payday_date, dependent_status, emergency_months_target, privacy_mode_default,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 25, 'single_no_dependents', 6, 0, ?, ?)`
      )
      .bind(
        userId,
        email,
        passwordDigest.hash,
        passwordDigest.salt,
        cleanName,
        cleanAvatar,
        nowIso,
        nowIso
      ),
    d1
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(sessionId, userId, tokenHash, expiresAt, userAgent.slice(0, 240), nowIso),
  ]);

  await seedDefaultCategories(d1, userId, nowIso);

  return {
    user: {
      id: userId,
      email,
      displayName: cleanName,
      avatarUrl: cleanAvatar,
      paydayDate: 25,
      dependentStatus: "single_no_dependents",
      emergencyMonthsTarget: 6,
      privacyModeDefault: false,
      createdAt: nowIso,
    },
    sessionToken,
    expiresAt,
    isNewUser: true,
  };
}

export async function loginUser(
  d1: D1Database,
  input: { email: string; password: string },
  userAgent = ""
): Promise<{ user: AuthUser; sessionToken: string; expiresAt: string }> {
  const email = input.email.trim().toLowerCase();
  const now = new Date();
  const nowIso = now.toISOString();

  const attempt = await d1
    .prepare("SELECT key, attempts, locked_until FROM login_attempts WHERE key = ?")
    .bind(email)
    .first<{ key: string; attempts: number; locked_until: string | null }>();

  if (attempt?.locked_until && new Date(attempt.locked_until).getTime() > now.getTime()) {
    throw new AuthError(
      "Too many failed attempts. Try again in a few minutes.",
      429
    );
  }

  const userRow = await d1
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(email)
    .first<UserRow>();

  const valid = userRow
    ? await verifyPassword(input.password, userRow.password_hash, userRow.password_salt)
    : false;

  if (!userRow || !valid) {
    const nextAttempts = (attempt?.attempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= MAX_FAILED_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_MS).toISOString()
        : null;
    await d1
      .prepare(
        `INSERT INTO login_attempts (key, attempts, locked_until, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           attempts = excluded.attempts,
           locked_until = excluded.locked_until,
           updated_at = excluded.updated_at`
      )
      .bind(email, nextAttempts, lockedUntil, nowIso)
      .run();

    throw new AuthError("Wrong email or password.", 401);
  }

  const sessionId = crypto.randomUUID();
  const sessionToken = generateRandomToken(32);
  const tokenHash = await sha256Hex(sessionToken);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  await d1.batch([
    d1.prepare("DELETE FROM login_attempts WHERE key = ?").bind(email),
    d1
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(sessionId, userRow.id, tokenHash, expiresAt, userAgent.slice(0, 240), nowIso),
  ]);

  return {
    user: mapUserRow(userRow),
    sessionToken,
    expiresAt,
  };
}

export async function getSessionContext(
  d1: D1Database,
  rawToken: string | null | undefined
): Promise<SessionContext | null> {
  if (!rawToken || rawToken.length < 32) {
    return null;
  }
  await ensureAvatarColumn(d1);
  const tokenHash = await sha256Hex(rawToken);
  const row = await d1
    .prepare(
      `SELECT
         s.id AS session_id,
         s.expires_at AS session_expires_at,
         u.id, u.email, u.password_hash, u.password_salt, u.display_name, u.avatar_url,
         u.payday_date, u.dependent_status, u.emergency_months_target,
         u.privacy_mode_default, u.created_at
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .bind(tokenHash)
    .first<UserRow & { session_id: string; session_expires_at: string }>();

  if (!row) {
    return null;
  }

  if (new Date(row.session_expires_at).getTime() <= Date.now()) {
    await d1.prepare("DELETE FROM sessions WHERE id = ?").bind(row.session_id).run();
    return null;
  }

  return {
    sessionId: row.session_id,
    user: mapUserRow(row),
  };
}

export async function logoutSession(d1: D1Database, rawToken: string): Promise<void> {
  const tokenHash = await sha256Hex(rawToken);
  await d1.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}

export async function logoutAllSessions(
  d1: D1Database,
  userId: string,
  exceptSessionId?: string
): Promise<void> {
  if (exceptSessionId) {
    await d1
      .prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?")
      .bind(userId, exceptSessionId)
      .run();
    return;
  }
  await d1.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId).run();
}

export async function updateUserProfile(
  d1: D1Database,
  userId: string,
  input: {
    displayName: string;
    paydayDate: number;
    dependentStatus: DependentStatus;
    emergencyMonthsTarget: number;
    privacyModeDefault: boolean;
    avatarUrl?: string | null;
  }
): Promise<AuthUser> {
  await ensureAvatarColumn(d1);
  const nowIso = new Date().toISOString();
  const hasAvatarUpdate = input.avatarUrl !== undefined;
  const normalizedAvatar =
    typeof input.avatarUrl === "string" && input.avatarUrl.trim() !== ""
      ? input.avatarUrl.trim()
      : null;

  if (hasAvatarUpdate) {
    await d1
      .prepare(
        `UPDATE users
         SET display_name = ?,
             avatar_url = ?,
             payday_date = ?,
             dependent_status = ?,
             emergency_months_target = ?,
             privacy_mode_default = ?,
             updated_at = ?
         WHERE id = ?`
      )
      .bind(
        input.displayName.trim(),
        normalizedAvatar,
        input.paydayDate,
        input.dependentStatus,
        input.emergencyMonthsTarget,
        input.privacyModeDefault ? 1 : 0,
        nowIso,
        userId
      )
      .run();
  } else {
    await d1
      .prepare(
        `UPDATE users
         SET display_name = ?,
             payday_date = ?,
             dependent_status = ?,
             emergency_months_target = ?,
             privacy_mode_default = ?,
             updated_at = ?
         WHERE id = ?`
      )
      .bind(
        input.displayName.trim(),
        input.paydayDate,
        input.dependentStatus,
        input.emergencyMonthsTarget,
        input.privacyModeDefault ? 1 : 0,
        nowIso,
        userId
      )
      .run();
  }

  const updated = await d1.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first<UserRow>();
  if (!updated) {
    throw new AuthError("Account not found.", 404);
  }
  return mapUserRow(updated);
}

export async function changeUserPassword(
  d1: D1Database,
  userId: string,
  currentSessionId: string,
  input: { currentPassword: string; newPassword: string }
): Promise<void> {
  const userRow = await d1
    .prepare("SELECT id, password_hash, password_salt FROM users WHERE id = ?")
    .bind(userId)
    .first<{ id: string; password_hash: string; password_salt: string }>();

  if (!userRow) {
    throw new AuthError("Account not found.", 404);
  }

  const valid = await verifyPassword(
    input.currentPassword,
    userRow.password_hash,
    userRow.password_salt
  );
  if (!valid) {
    throw new AuthError("Your current password is not correct.", 400);
  }

  const digest = await hashPassword(input.newPassword);
  const nowIso = new Date().toISOString();

  await d1.batch([
    d1
      .prepare(
        "UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?"
      )
      .bind(digest.hash, digest.salt, nowIso, userId),
    d1
      .prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?")
      .bind(userId, currentSessionId),
  ]);
}

export async function createLocalResetToken(
  d1: D1Database,
  email: string
): Promise<{ resetToken: string | null; expiresAt: string | null }> {
  const normalized = email.trim().toLowerCase();
  const user = await d1
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(normalized)
    .first<{ id: string }>();

  if (!user) {
    return { resetToken: null, expiresAt: null };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS).toISOString();
  const resetToken = generateRandomToken(24);
  const tokenHash = await sha256Hex(resetToken);

  await d1
    .prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, NULL, ?)`
    )
    .bind(crypto.randomUUID(), user.id, tokenHash, expiresAt, nowIso)
    .run();

  return { resetToken, expiresAt };
}

export async function confirmPasswordReset(
  d1: D1Database,
  rawToken: string,
  newPassword: string
): Promise<void> {
  const tokenHash = await sha256Hex(rawToken.trim());
  const row = await d1
    .prepare(
      `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = ?`
    )
    .bind(tokenHash)
    .first<{ id: string; user_id: string; expires_at: string; used_at: string | null }>();

  if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
    throw new AuthError("This reset link is not valid or has expired.", 400);
  }

  const digest = await hashPassword(newPassword);
  const nowIso = new Date().toISOString();

  await d1.batch([
    d1
      .prepare(
        "UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?"
      )
      .bind(digest.hash, digest.salt, nowIso, row.user_id),
    d1
      .prepare("UPDATE password_reset_tokens SET used_at = ? WHERE id = ?")
      .bind(nowIso, row.id),
    d1.prepare("DELETE FROM sessions WHERE user_id = ?").bind(row.user_id),
  ]);
}
