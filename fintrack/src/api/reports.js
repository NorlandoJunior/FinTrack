
import { supabase } from "../lib/supabaseClient";

// Returns the authenticated user's expense totals grouped by category for a month.
export async function fetchSpendingByCategory(month) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("User not authenticated.");

  const [year, m] = month.split("-").map(Number);
  const lastDay = new Date(year, m, 0).getDate();

  const start = `${month}-01`;
  const end = `${month}-${String(lastDay).padStart(2, "0")}`;

  const { data, error } = await supabase
    .from("expenses")
    .select("amount, category")
    .eq("user_id", user.id)
    .gte("date", start)
    .lte("date", end);

  if (error) throw error;

  const totals = {};

  for (const row of data) {
    const category = row.category || "Other";
    totals[category] =
      (totals[category] || 0) + Number(row.amount);
  }

  return Object.entries(totals)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

// Returns monthly expense totals for the requested number of recent months.
export async function fetchMonthlyComparison(months = 6) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("User not authenticated.");

  const now = new Date();

  const start = new Date(
    now.getFullYear(),
    now.getMonth() - (months - 1),
    1
  );

  const startStr = `${start.getFullYear()}-${String(
    start.getMonth() + 1
  ).padStart(2, "0")}-01`;

  const { data, error } = await supabase
    .from("expenses")
    .select("amount, date")
    .eq("user_id", user.id)
    .gte("date", startStr);

  if (error) throw error;

  const totals = {};

  for (const row of data) {
    const key = row.date.slice(0, 7);
    totals[key] = (totals[key] || 0) + Number(row.amount);
  }

  const result = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(
      now.getFullYear(),
      now.getMonth() - i,
      1
    );

    const key = `${d.getFullYear()}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}`;

    result.push({
      month: key,
      total: totals[key] || 0,
    });
  }

  return result;
}
