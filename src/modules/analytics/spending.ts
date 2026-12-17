import { daysInMonth, periodRange, stepPeriod } from "@/src/lib/format/period";

export interface CategorySpending {
  /** Null for what is in no category: transfer fees, and entries saved without one. */
  categoryId: string | null;
  name: string;
  amount: number;
}

export interface MonthSpending {
  month: string;
  /** The largest first. They add up to the month's expenses. */
  categories: CategorySpending[];
  /** What was spent on each day of the month. */
  days: number[];
  /** The same for the month before. */
  previousDays: number[];
}

/** Of a transfer or a savings deposit only the fee is spent, so it gets a line of its own. */
const IS_MOVED = "t.type IN ('transfer', 'saving_contribution')";
const SPENT = `SUM(CASE WHEN ${IS_MOVED} THEN t.admin_fee ELSE t.amount + t.admin_fee END)`;

/** Where the money of one month went, and how fast, next to the month before. */
export async function getMonthSpending(
  d1: D1Database,
  userId: string,
  month: string
): Promise<MonthSpending> {
  const { fromDate, toDate } = periodRange(month);
  const previousMonth = stepPeriod(month, -1);

  const [categoryRows, dayRows] = await Promise.all([
    d1
      .prepare(
        `SELECT
           CASE WHEN ${IS_MOVED} THEN NULL ELSE COALESCE(pc.id, c.id) END AS cat_id,
           CASE WHEN ${IS_MOVED} THEN 'Transfer Fees'
             ELSE COALESCE(pc.name, c.name, 'No category') END AS cat_name,
           ${SPENT} AS spent
         FROM transactions t
         LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
         LEFT JOIN categories pc ON pc.id = c.parent_id AND pc.user_id = t.user_id
         WHERE t.user_id = ? AND t.type <> 'income' AND t.date >= ? AND t.date <= ?
         GROUP BY cat_id, cat_name
         HAVING spent > 0
         ORDER BY spent DESC, cat_name`
      )
      .bind(userId, fromDate, toDate)
      .all<{ cat_id: string | null; cat_name: string; spent: number }>(),
    d1
      .prepare(
        `SELECT t.date AS day, ${SPENT} AS spent
         FROM transactions t
         WHERE t.user_id = ? AND t.type <> 'income' AND t.date >= ? AND t.date <= ?
         GROUP BY t.date`
      )
      .bind(userId, `${previousMonth}-01`, toDate)
      .all<{ day: string; spent: number }>(),
  ]);

  const perDay = (ofMonth: string) => {
    const days = new Array<number>(daysInMonth(ofMonth)).fill(0);
    for (const row of dayRows.results) {
      if (row.day.startsWith(ofMonth)) days[Number(row.day.slice(8, 10)) - 1] += Number(row.spent);
    }
    return days;
  };

  return {
    month,
    categories: categoryRows.results.map((row) => ({
      categoryId: row.cat_id,
      name: row.cat_name,
      amount: Number(row.spent),
    })),
    days: perDay(month),
    previousDays: perDay(previousMonth),
  };
}
