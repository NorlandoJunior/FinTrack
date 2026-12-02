import React, { useState, useEffect } from "react";
import { supabase } from "./lib/supabaseClient";
import Signup from "./Signup";
import Login from "./Login";
import "./App.css";
import "./index.css";
import Reports from "./components/Reports";


// Renders the SVG icon associated with the requested icon type.
function Icon({ type }) {
  const icons = {
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 8h18M16 14h2M6 5V3h12" />
      </>
    ),
    receipt: (
      <>
        <path d="M5 3h14v18l-3-2-4 2-4-2-3 2z" />
        <path d="M8 8h8M8 12h5M8 16h3" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <path d="M12 14v3l2 1" />
      </>
    ),
    chart: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 6-7" />
        <path d="M16 6h4v4" />
      </>
    ),
    dashboard: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="1" />
        <rect x="13" y="3" width="8" height="18" rx="1" />
        <rect x="3" y="13" width="8" height="8" rx="1" />
      </>
    ),
    future: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18M7 14h10M7 17h7" />
      </>
    ),
    installments: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20M7 15h3M15 15h2" />
      </>
    ),
    repeat: (
      <>
        <path d="m17 2 4 4-4 4" />
        <path d="M3 11V9a3 3 0 0 1 3-3h15" />
        <path d="m7 22-4-4 4-4" />
        <path d="M21 13v2a3 3 0 0 1-3 3H3" />
      </>
    ),
    reports: (
      <>
        <path d="M3 3v18h18" />
        <path d="M18 17V9M13 17V5M8 17v-3" />
      </>
    ),
    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
      </>
    ),
    backup: (
      <>
        <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
        <path d="M5 17v3h14v-3" />
      </>
    ),
  };

  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[type]}
    </svg>
  );
}


// Displays a consistently styled label above a content section.
function SectionLabel({ children }) {
  return <div className="section-label">{children}</div>;
}

// Calculates the next monthly date while handling months with fewer days.
function getNextMonthlyDueDate(date, dayOfMonth) {
  const [year, month] = date.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(year, month, 1));
  const nextYear = nextMonth.getUTCFullYear();
  const nextMonthIndex = nextMonth.getUTCMonth();
  const lastDayOfMonth = new Date(
    Date.UTC(nextYear, nextMonthIndex + 1, 0)
  ).getUTCDate();
  const nextDay = Math.min(dayOfMonth, lastDayOfMonth);

  return `${nextYear}-${String(nextMonthIndex + 1).padStart(2, "0")}-${String(
    nextDay
  ).padStart(2, "0")}`;
}

// Checks whether a recurring expense has reached its configured occurrence limit.
function isRecurringExpenseComplete(expense) {
  const totalOccurrences = Number(expense.totalOccurrences);
  return (
    Number.isInteger(totalOccurrences) &&
    totalOccurrences > 0 &&
    Number(expense.occurrencesCreated || 0) >= totalOccurrences
  );
}

const FINANCIAL_BACKUP_TABLES = [
  {
    name: "recurring_expenses",
    label: "Recurring expenses",
    conflict: "id",
  },
  { name: "incomes", label: "Income records", conflict: "id" },
  { name: "budgets", label: "Monthly budgets", conflict: "user_id,month" },
  {
    name: "scheduled_payments",
    label: "Scheduled payments",
    conflict: "id",
  },
  {
    name: "installment_purchases",
    label: "Installment purchases",
    conflict: "id",
  },
  { name: "expenses", label: "Expense records", conflict: "id" },
  {
    name: "installment_payments",
    label: "Installment payments",
    conflict: "purchase_id,installment_number",
  },
];


// Renders the financial dashboard and coordinates user data and navigation.
function Dashboard({ onLogout, logoutPending, logoutError }) {
  const [userId, setUserId] = useState(null);
  const [userInitial, setUserInitial] = useState("U");
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState(null);

  // Navigation state
  const [activeSection, setActiveSection] = useState("dashboard");
  
  // =========================================
  // SIDEBAR STATES
  // =========================================
  const [expanded, setExpanded] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);


// =========================================
// USER AUTHENTICATION
// =========================================

useEffect(() => {
  // Loads the authenticated user's identity and initials for the dashboard.
  async function getAuthenticatedUser() {
    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      if (!data.user) {
        throw new Error("User not authenticated.");
      }

      setUserId(data.user.id);
      const displayName =
        data.user.user_metadata?.full_name ||
        data.user.user_metadata?.name ||
        data.user.email ||
        "";
      setUserInitial(
        Array.from(displayName.trim())[0]?.toLocaleUpperCase("pt-BR") || "U"
      );
    } catch (error) {
      console.error("Error identifying user:", error);
      setDataError(error.message);
      setDataLoading(false);
    }
  }

  getAuthenticatedUser();
}, []);

  // =========================================
  // INCOME MANAGEMENT - STATES
  // =========================================

  const [incomes, setIncomes] = useState([]);

  const [incomeForm, setIncomeForm] = useState({
    amount: "",
    description: "",
    category: "",
    date: new Date().toISOString().slice(0, 10),
  });
  const [editingIncomeId, setEditingIncomeId] = useState(null);

  const [expenses, setExpenses] = useState([]);

// =========================================
// LOAD EXPENSES FROM SUPABASE
// =========================================

useEffect(() => {
  if (!userId) return;

  // Loads the user's expenses and adapts payment method fields for the UI.
  async function loadExpenses() {
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("user_id", userId)
        .order("date", { ascending: false });

      if (error) throw error;

      const formattedExpenses = (data || []).map((expense) => ({
        ...expense,
        paymentMethod: expense.payment_method,
      }));

      setExpenses(formattedExpenses);
    } catch (error) {
      console.error("Error loading expenses:", error);
      setDataError(error.message);
    }
  }

  loadExpenses();
}, [userId]);

// =========================================
// LOAD SCHEDULED PAYMENTS FROM SUPABASE
// =========================================

useEffect(() => {
  if (!userId) return;

  // Loads scheduled payments and maps database fields to the dashboard model.
  async function loadScheduledPayments() {
    try {
      const { data, error } = await supabase
        .from("scheduled_payments")
        .select("*")
        .eq("user_id", userId)
        .order("due_date", { ascending: true });

      if (error) throw error;

      const formattedPayments = (data || []).map((payment) => ({
        ...payment,
        date: payment.due_date,
        paymentMethod: payment.payment_method,
      }));

      setScheduledPayments(formattedPayments);
    } catch (error) {
      console.error("Error loading scheduled payments:", error);
      setDataError(error.message);
    }
  }

  loadScheduledPayments();
}, [userId]);


  // =========================================
  // LOAD MONTHLY BUDGET FROM SUPABASE
  // =========================================
  useEffect(() => {
    if (!userId) return;

    // Loads the spending limit configured for the current month.
    async function loadMonthlyBudget() {
      const currentMonth = new Date();
      const monthStart = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        1
      )
        .toISOString()
        .slice(0, 10);

      try {
        const { data, error } = await supabase
          .from("budgets")
          .select("*")
          .eq("user_id", userId)
          .eq("month", monthStart)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          setMonthlyBudget(Number(data.amount));
          setBudgetForm(String(data.amount));
        } else {
          setMonthlyBudget(0);
          setBudgetForm("");
        }
      } catch (error) {
        console.error("Error loading monthly budget:", error);
        setDataError(error.message);
      }
    }

    loadMonthlyBudget();
  }, [userId]);

  //========================================
  // LOAD RECURRING EXPENSES FROM SUPABASE  
  //========================================
  React.useEffect(() => {
  if (!userId) return;

    // Loads active recurring expenses for the authenticated user.
  async function loadRecurringExpenses() {
    try {
      const { data, error } = await supabase
        .from("recurring_expenses")
        .select("*")
        .eq("user_id", userId)
        .eq("is_active", true)
        .order("next_due_date", { ascending: true });

      if (error) throw error;

      const formattedExpenses = (data || []).map((expense) => ({
        ...expense,
        nextDueDate: expense.next_due_date,
        totalOccurrences: expense.total_occurrences,
        occurrencesCreated: expense.occurrences_created,
        dayOfMonth: expense.day_of_month,
        paymentMethod: expense.payment_method,
      }));

      setRecurringExpenses(formattedExpenses);
    } catch (error) {
      console.error("Error loading recurring expenses:", error);
      setDataError(error.message);
    }
  }

  loadRecurringExpenses();
}, [userId]);


// =========================================
// BUDGET MANAGEMENT - STATES
// =========================================  

  const [monthlyBudget, setMonthlyBudget] = useState(0);
  const [budgetForm, setBudgetForm] = useState("");
  
  const [scheduledPayments, setScheduledPayments] = useState([]);

  const [recurringExpenses, setRecurringExpenses] = useState([]);

  const recurringDataRef = React.useRef({ expenses, recurringExpenses });

  const [installmentPurchases, setInstallmentPurchases] = useState([]);

  // =========================================
  // LOAD INCOMES FROM SUPABASE
  // =========================================
  useEffect(() => {
   if (!userId) return;

   // Loads the user's income records and updates the loading state.
   async function loadIncomes() {
    setDataLoading(true);
    setDataError(null);

    try {
      const { data, error } = await supabase
        .from("incomes")
        .select("*")
        .eq("user_id", userId)
        .order("date", { ascending: false });

      if (error) {
        throw error;
      }

      setIncomes(data || []);
    } catch (error) {
      console.error("Error loading incomes:", error);
      setDataError(error.message);
    } finally {
      setDataLoading(false);
    }
  }

  loadIncomes();
}, [userId]);


  const totalIncome = incomes.reduce(
    (total, income) => total + Number(income.amount),
    0
  );
  const currentDate = new Date();
  const currentMonth = `${currentDate.getFullYear()}-${String(
    currentDate.getMonth() + 1
  ).padStart(2, "0")}`;
  const today = `${currentMonth}-${String(currentDate.getDate()).padStart(2, "0")}`;
  const currentMonthIncomes = incomes.filter((income) =>
    income.date.startsWith(currentMonth)
  );
  const currentMonthExpenses = expenses.filter((expense) =>
    expense.date.startsWith(currentMonth)
  );
  const monthlyIncomeTotal = currentMonthIncomes.reduce(
    (total, income) => total + Number(income.amount),
    0
  );
  const monthlyExpenseTotal = currentMonthExpenses.reduce(
    (total, expense) => total + Number(expense.amount),
    0
  );
  const remainingBudget = monthlyBudget - monthlyExpenseTotal;
  const budgetProgress = monthlyBudget
    ? Math.min((monthlyExpenseTotal / monthlyBudget) * 100, 100)
    : 0;
  const upcomingPayments = [
    ...scheduledPayments.filter((payment) => payment.date >= today),
    ...recurringExpenses
      .filter(
        (expense) =>
          expense.nextDueDate >= today && !isRecurringExpenseComplete(expense)
      )
      .map((expense) => ({
        ...expense,
        date: expense.nextDueDate,
        isRecurring: true,
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date));
  const recentTransactions = [
    ...incomes.map((income) => ({ ...income, type: "income" })),
    ...expenses.map((expense) => ({ ...expense, type: "expense" })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  React.useEffect(() => {
    recurringDataRef.current = { expenses, recurringExpenses };

    // Creates overdue recurring expenses and advances their next due dates.
    function processDueRecurringExpenses() {
      const currentDate = new Date();
      const processingMonth = `${currentDate.getFullYear()}-${String(
        currentDate.getMonth() + 1
      ).padStart(2, "0")}`;
      const processingDate = `${processingMonth}-${String(
        currentDate.getDate()
      ).padStart(2, "0")}`;
      const currentData = recurringDataRef.current;
      const knownExpenseIds = new Set(
        currentData.expenses.map((expense) => expense.id)
      );
      const generatedExpenses = [];
      let recurringExpensesChanged = false;

      const updatedRecurringExpenses = currentData.recurringExpenses.map(
        (recurringExpense) => {
          let nextDueDate = recurringExpense.nextDueDate;
          let occurrencesCreated = Number(
            recurringExpense.occurrencesCreated || 0
          );
          const totalOccurrences = Number(recurringExpense.totalOccurrences);

          while (
            nextDueDate <= processingDate &&
            (!totalOccurrences || occurrencesCreated < totalOccurrences)
          ) {
            const expenseId = `recurring-${recurringExpense.id}-${nextDueDate}`;
            const paymentNumber = occurrencesCreated + 1;
            if (!knownExpenseIds.has(expenseId)) {
              generatedExpenses.push({
                id: expenseId,
                amount: recurringExpense.amount,
                description: recurringExpense.description,
                category: recurringExpense.category,
                date: nextDueDate,
                paymentMethod: recurringExpense.paymentMethod,
                paymentNumber,
                paymentCount: totalOccurrences || null,
              });
              knownExpenseIds.add(expenseId);
            }

            occurrencesCreated = paymentNumber;
            nextDueDate = getNextMonthlyDueDate(
              nextDueDate,
              recurringExpense.dayOfMonth
            );
          }

          if (
            nextDueDate !== recurringExpense.nextDueDate ||
            occurrencesCreated !==
              Number(recurringExpense.occurrencesCreated || 0)
          ) {
            recurringExpensesChanged = true;
            return { ...recurringExpense, nextDueDate, occurrencesCreated };
          }

          return recurringExpense;
        }
      );

      if (generatedExpenses.length > 0) {
        setExpenses((previousExpenses) => {
          const existingIds = new Set(
            previousExpenses.map((expense) => expense.id)
          );
          return [
            ...previousExpenses,
            ...generatedExpenses.filter(
              (expense) => !existingIds.has(expense.id)
            ),
          ];
        });
      }

      if (recurringExpensesChanged) {
        setRecurringExpenses(updatedRecurringExpenses);
      }
    }

    const initialTimer = window.setTimeout(processDueRecurringExpenses, 0);
    const intervalTimer = window.setInterval(
      processDueRecurringExpenses,
      60_000
    );

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
    };
  }, [expenses, recurringExpenses]);

 
  // Saves or updates the current month's spending limit.
  async function handleSaveBudget(event) {
    event.preventDefault();

    if (!userId) {
      setDataError("User not authenticated.");
      return;
    }

    const currentMonth = new Date();
    const monthStart = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      1
    )
      .toISOString()
      .slice(0, 10);

    const budgetData = {
      user_id: userId,
      amount: Number(budgetForm),
      month: monthStart,
    };

    try {
      const { data, error } = await supabase
        .from("budgets")
        .upsert(budgetData, { onConflict: "user_id,month" })
        .select()
        .single();

      if (error) throw error;

      setMonthlyBudget(Number(data.amount));
      setBudgetForm(String(data.amount));
      setDataError(null);
    } catch (error) {
      console.error("Error saving monthly budget:", error);
      setDataError(error.message);
    }
  }


  // Clears the income form and exits edit mode.
  function resetIncomeForm() {
    setIncomeForm({
      amount: "",
      description: "",
      category: "",
      date: new Date().toISOString().slice(0, 10),
    });
    setEditingIncomeId(null);
  }

  
// Creates a new income record or saves changes to the record being edited.
async function handleAddIncome(event) {
  event.preventDefault();

  if (!userId) {
    setDataError("User not authenticated.");
    return;
  }

  setDataError(null);

  const incomeData = {
    user_id: userId,
    description: incomeForm.description,
    amount: Number(incomeForm.amount),
    category: incomeForm.category,
    date: incomeForm.date,
  };

  try {
    if (editingIncomeId) {
      const { data, error } = await supabase
        .from("incomes")
        .update(incomeData)
        .eq("id", editingIncomeId)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) throw error;

      setIncomes((previousIncomes) =>
        previousIncomes.map((income) =>
          income.id === editingIncomeId ? data : income
        )
      );
    } else {
      const { data, error } = await supabase
        .from("incomes")
        .insert(incomeData)
        .select()
        .single();

      if (error) throw error;

      setIncomes((previousIncomes) => [data, ...previousIncomes]);
    }

    resetIncomeForm();
  } catch (error) {
    console.error("Error saving income:", error);
    setDataError(error.message);
  }
}

// Copies the selected income record into the edit form.
function handleEditIncome(income) {
  setEditingIncomeId(income.id);

  setIncomeForm({
    description: income.description,
    amount: String(income.amount),
    category: income.category || "",
    date: income.date,
  });
}

// Confirms and deletes an income record from the database and local state.
async function handleDeleteIncome(incomeId) {
  if (!window.confirm("Delete this income? This action cannot be undone.")) {
    return;
  }

  if (!userId) {
    setDataError("User not authenticated.");
    return;
  }

  setDataError(null);

  try {
    const { error } = await supabase
      .from("incomes")
      .delete()
      .eq("id", incomeId)
      .eq("user_id", userId);

    if (error) throw error;

    setIncomes((previousIncomes) =>
      previousIncomes.filter((income) => income.id !== incomeId)
    );

    if (editingIncomeId === incomeId) {
      resetIncomeForm();
    }
  } catch (error) {
    console.error("Error deleting income:", error);
    setDataError(error.message);
  }
}


  // =========================================
  // NAVIGATION
  // =========================================

  const navigation = [
    { id: "dashboard", label: "Financial Dashboard", icon: "dashboard" },
    { id: "income", label: "Income Management", icon: "wallet" },
    { id: "expenses", label: "Expense Tracking", icon: "receipt" },
    { id: "installments", label: "Installment Management", icon: "installments" },
    { id: "budget", label: "Monthly Budget Management", icon: "chart" },
    { id: "upcoming", label: "Upcoming Payments", icon: "calendar" },
    { id: "recurring", label: "Recurring Expenses", icon: "repeat" },
    { id: "reports", label: "Financial Reports", icon: "reports" },
    { id: "backup", label: "Backup & Transfer", icon: "backup" },
  ];

  const currentPage = navigation.find(
  (item) => item.id === activeSection
   );

  // Determines whether the current viewport uses the mobile layout.
  const isMobile = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 760px)").matches;

  return (
    <div
      className={`dashboard-layout ${
        expanded ? "sidebar-expanded" : "sidebar-collapsed"
      } ${mobileSidebarOpen ? "mobile-sidebar-open" : ""}`}
    >
      {mobileSidebarOpen && (
        <button
          className="dashboard-sidebar-backdrop"
          type="button"
          aria-label="Close dashboard navigation"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
        <div className="sidebar-top">
          <a href="/" className="dashboard-brand">
            {expanded ? "FinTrack" : "F"}
          </a>

          <button
            className="sidebar-toggle"
            onClick={() => {
              if (isMobile()) {
                setMobileSidebarOpen((open) => !open);
                setExpanded(true);
              } else {
                setExpanded((open) => !open);
              }
            }}
            aria-label={
              isMobile()
                ? mobileSidebarOpen
                  ? "Close dashboard navigation"
                  : "Open dashboard navigation"
                : expanded
                ? "Collapse sidebar"
                : "Expand sidebar"
            }
            aria-expanded={isMobile() ? mobileSidebarOpen : expanded}
            title={
              isMobile()
                ? "Toggle navigation"
                : expanded
                ? "Collapse menu"
                : "Expand menu"
            }
          >
            <Icon type="menu" />
          </button>
        </div>

        <nav className="dashboard-navigation">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`sidebar-link ${activeSection === item.id ? "active" : ""}`}
              onClick={() => {
                setActiveSection(item.id);
                setMobileSidebarOpen(false);
              }}
              title={!expanded ? item.label : undefined}
              aria-current={activeSection === item.id ? "page" : undefined}
            >
              <Icon type={item.icon} />
              {expanded && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {expanded && <span>Personal Finance</span>}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-heading-group">
            <button
              className="dashboard-mobile-menu"
              type="button"
              aria-label={
                mobileSidebarOpen
                  ? "Close dashboard navigation"
                  : "Open dashboard navigation"
              }
              aria-expanded={mobileSidebarOpen}
              onClick={() => {
                setExpanded(true);
                setMobileSidebarOpen((open) => !open);
              }}
            >
              <Icon type="menu" />
            </button>
            <div className="dashboard-heading-copy">
              <span className="dashboard-eyebrow">FINTRACK / OVERVIEW</span>
              <h1>{currentPage.label}</h1>
            </div>
          </div>

          <div className="dashboard-user">
            <div className="user-avatar" aria-label="User profile initial">
              {userInitial}
            </div>
            {expanded && <span className="dashboard-user-label">My Account</span>}
            <button
              type="button"
              className="logout-button"
              onClick={onLogout}
              disabled={logoutPending}
              aria-label={logoutPending ? "Signing out" : "Log out"}
              title={logoutPending ? "Signing out" : "Log out"}
            >
              <Icon type="logout" />
              {expanded && (
                <span>{logoutPending ? "Signing out..." : "Logout"}</span>
              )}
            </button>
          </div>
        </header>

        {logoutError && (
          <div className="logout-error" role="alert">
            {logoutError}
          </div>
        )}

        {/* =====================================
            FINANCIAL DASHBOARD
        ===================================== */}

        {activeSection === "dashboard" ? (
          <section className="dashboard-content">
            <div className="welcome-section">
              <div>
                <h2>Welcome back!</h2>
                <p>Here is an overview of your financial situation.</p>
              </div>
              <span className="demo-label">THIS MONTH</span>
            </div>

            {/* FINANCIAL SUMMARY */}
            <div className="financial-cards">
              <article className="financial-card balance-card">
                <span>Available Balance</span>
                <strong>
                  {(monthlyIncomeTotal - monthlyExpenseTotal).toLocaleString(
                    "pt-BR",
                    { style: "currency", currency: "BRL" }
                  )}
                </strong>
                <small>Income minus expenses this month</small>
              </article>

              <article className="financial-card">
                <span>Total Income</span>
                <strong>
                  {monthlyIncomeTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
                <small>This month</small>
              </article>

              <article className="financial-card">
                <span>Total Expenses</span>
                <strong>
                  {monthlyExpenseTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
                <small>This month</small>
              </article>
            </div>

            {/* LOWER CONTENT */}
            <div className="dashboard-grid">
              <article className="dashboard-panel spending-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Monthly Budget</h3>
                    <p>Your spending progress</p>
                  </div>
                  <Icon type="chart" />
                </div>

                <div className="budget-values">
                  <strong>
                    {monthlyExpenseTotal.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </strong>
                  <span>
                    {monthlyBudget
                      ? `of ${monthlyBudget.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}`
                      : "spent this month"}
                  </span>
                </div>

                {monthlyBudget > 0 && (
                  <div
                    className={`budget-progress ${
                      remainingBudget < 0 ? "over-budget" : ""
                    }`}
                    role="progressbar"
                    aria-label="Monthly budget used"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={Math.round(budgetProgress)}
                  >
                    <div style={{ width: `${budgetProgress}%` }} />
                  </div>
                )}

                <div className="budget-footer">
                  <span>
                    {monthlyBudget
                      ? `${((monthlyExpenseTotal / monthlyBudget) * 100).toFixed(
                          1
                        )}% used`
                      : "No monthly limit set"}
                  </span>
                  <strong className={remainingBudget < 0 ? "over-budget-text" : ""}>
                    {monthlyBudget
                      ? `${remainingBudget.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })} ${remainingBudget < 0 ? "over budget" : "remaining"}`
                      : "Set a budget limit"}
                  </strong>
                </div>
                <button
                  type="button"
                  className="panel-link-button"
                  onClick={() => setActiveSection("budget")}
                >
                  Manage monthly budget
                </button>
              </article>

              <article className="dashboard-panel payments-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Upcoming Payments</h3>
                    <p>Your next financial commitments</p>
                  </div>
                  <Icon type="calendar" />
                </div>

                {upcomingPayments.length > 0 ? (
                  upcomingPayments.slice(0, 4).map((payment) => (
                    <div className="payment-item" key={payment.id}>
                      <div>
                        <strong>{payment.description}</strong>
                        <span>
                          {new Date(
                            `${payment.date}T12:00:00`
                          ).toLocaleDateString("pt-BR")}
                          {payment.isRecurring &&
                            ` · Monthly${
                              payment.totalOccurrences
                                ? ` · Payment ${
                                    Number(payment.occurrencesCreated || 0) + 1
                                  } of ${payment.totalOccurrences}`
                                : ""
                            }`}
                        </span>
                      </div>
                      <strong>
                        {Number(payment.amount).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </strong>
                    </div>
                  ))
                ) : (
                  <p className="panel-empty-message">
                    No upcoming payments scheduled.
                  </p>
                )}
                <button
                  type="button"
                  className="panel-link-button"
                  onClick={() => setActiveSection("upcoming")}
                >
                  Manage upcoming payments
                </button>
              </article>

              <article className="dashboard-panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent Transactions</h3>
                    <p>Your latest financial activity</p>
                  </div>
                  <Icon type="receipt" />
                </div>

                {recentTransactions.length > 0 ? (
                  recentTransactions.map((transaction) => (
                    <div className="transaction-item" key={transaction.id}>
                      <span>
                        {transaction.description} ·{" "}
                        {new Date(
                          `${transaction.date}T12:00:00`
                        ).toLocaleDateString("pt-BR")}
                      </span>
                      <strong
                        className={
                          transaction.type === "income"
                            ? "income-value"
                            : "expense-value"
                        }
                      >
                        {transaction.type === "income" ? "+" : "−"}{" "}
                        {Number(transaction.amount).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </strong>
                    </div>
                  ))
                ) : (
                  <p className="panel-empty-message">
                    Your recent transactions will appear here.
                  </p>
                )}
              </article>
            </div>
          </section>
        ) : activeSection === "income" ? (
          /* =====================================
             INCOME MANAGEMENT
          ===================================== */
          <section className="dashboard-content income-content">
            <div className="income-welcome">
              <div>
                <span className="income-eyebrow">FINANCIAL MANAGEMENT</span>
                <h2>Manage your income</h2>
                <p>Track and organize the money you receive.</p>
              </div>
              <span className="demo-label">INCOME MANAGEMENT</span>
            </div>

            <article className="income-summary-card">
              <div className="income-summary-icon">
                <Icon type="wallet" />
              </div>
              <div>
                <span>Total Income</span>
                <strong>
                  {totalIncome.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
                <small>{incomes.length} income records</small>
              </div>
            </article>

            <article className="dashboard-panel income-form-panel">
              <div className="income-panel-heading">
                <div>
                  <h3>{editingIncomeId ? "Edit Income" : "Add New Income"}</h3>
                  <p>
                    {editingIncomeId
                      ? "Update the details of this income."
                      : "Enter the details of the income you received."}
                  </p>
                </div>
                <span className="income-plus">{editingIncomeId ? "✎" : "+"}</span>
              </div>

              <form className="income-form" onSubmit={handleAddIncome}>
                <div className="income-field">
                  <label htmlFor="income-description">Description</label>
                  <input
                    id="income-description"
                    type="text"
                    placeholder="e.g. Monthly salary"
                    value={incomeForm.description}
                    onChange={(event) =>
                      setIncomeForm({
                        ...incomeForm,
                        description: event.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="income-field">
                  <label htmlFor="income-amount">Amount (R$)</label>
                  <input
                    id="income-amount"
                    type="number"
                    placeholder="0.00"
                    min="0.01"
                    step="0.01"
                    value={incomeForm.amount}
                    onChange={(event) =>
                      setIncomeForm({
                        ...incomeForm,
                        amount: event.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="income-field">
                  <label htmlFor="income-category">Category</label>
                  <select
                    id="income-category"
                    value={incomeForm.category}
                    onChange={(event) =>
                      setIncomeForm({
                        ...incomeForm,
                        category: event.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select a category</option>
                    <option value="Salary">Salary</option>
                    <option value="Freelance">Freelance</option>
                    <option value="Business">Business</option>
                    <option value="Investments">Investments</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="income-field">
                  <label htmlFor="income-date">Date</label>
                  <input
                    id="income-date"
                    type="date"
                    value={incomeForm.date}
                    onChange={(event) =>
                      setIncomeForm({
                        ...incomeForm,
                        date: event.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="income-form-actions expense-form-actions">
                  {editingIncomeId && (
                    <button
                      type="button"
                      className="cancel-expense-button"
                      onClick={resetIncomeForm}
                    >
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="add-income-button">
                    {editingIncomeId ? "Save Changes" : "+ Add Income"}
                  </button>
                </div>
              </form>
            </article>

            <article className="dashboard-panel income-records-panel">
              <div className="income-panel-heading">
                <div>
                  <h3>Income Records</h3>
                  <p>All your registered income transactions.</p>
                </div>
                <Icon type="receipt" />
              </div>

              {incomes.length > 0 ? (
                <div className="income-record-list">
                  {[...incomes]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((income) => (
                      <div className="income-record" key={income.id}>
                        <div className="income-record-icon">
                          <Icon type="wallet" />
                        </div>
                        <div className="income-record-info">
                          <strong>{income.description}</strong>
                          <span>
                            {income.category} ·{" "}
                            {new Date(
                              `${income.date}T12:00:00`
                            ).toLocaleDateString("pt-BR")}
                          </span>
                        </div>
                        <strong className="income-record-amount">
                          +{" "}
                          {Number(income.amount).toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </strong>
                        <div className="expense-record-actions income-record-actions">
                          <button
                            type="button"
                            onClick={() => handleEditIncome(income)}
                            aria-label={`Edit ${income.description}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIncome(income.id)}
                            aria-label={`Delete ${income.description}`}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="income-empty-state">
                  <Icon type="wallet" />
                  <h4>No income records yet</h4>
                  <p>Your registered income transactions will appear here.</p>
                </div>
              )}
            </article>
          </section>
        ) : activeSection === "expenses" ? (
          <ExpenseManagement
           expenses={expenses}
           setExpenses={setExpenses}
           userId={userId}/>
        ) : activeSection === "installments" ? (
           <InstallmentManagement
           purchases={installmentPurchases}
           setPurchases={setInstallmentPurchases}
           today={today}
           userId={userId}/>
        ) : activeSection === "budget" ? (
          <BudgetManagement
            budgetForm={budgetForm}
            setBudgetForm={setBudgetForm}
            monthlyBudget={monthlyBudget}
            monthlyExpenseTotal={monthlyExpenseTotal}
            remainingBudget={remainingBudget}
            budgetProgress={budgetProgress}
            onSaveBudget={handleSaveBudget}
          />
        ) : activeSection === "upcoming" ? (
          <UpcomingPaymentsManagement
           payments={scheduledPayments}
           setPayments={setScheduledPayments}
           recurringExpenses={recurringExpenses}
           today={today}
           userId={userId}/>
        ) : activeSection === "recurring" ? (
            <RecurringExpensesManagement
            recurringExpenses={recurringExpenses}
            setRecurringExpenses={setRecurringExpenses}
            today={today}
            userId={userId}
            />
        ) : activeSection === "reports" ? (
            <Reports/>

        ) : activeSection === "backup" ? (
          <FinancialBackupManagement userId={userId} />

        ) : (
          /* =====================================
             OTHER SECTIONS - UNDER DEVELOPMENT
          ===================================== */
          <section className="dashboard-content">
            <div className="dashboard-panel coming-soon">
              <div className="coming-soon-icon">
                <Icon type={currentPage.icon} />
              </div>
              <h2>{currentPage.label}</h2>
              <p>
                This section is part of the FinTrack project. Its functionality
                will be implemented in upcoming development stages.
              </p>
              <span className="demo-label">UNDER DEVELOPMENT</span>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

// Provides JSON export and import for the authenticated user's financial data.
function FinancialBackupManagement({ userId }) {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [importedCounts, setImportedCounts] = useState(null);

  // Loads every row from a table in pages to avoid response-size limits.
  async function loadAllRows(tableName) {
    const pageSize = 1000;
    const rows = [];
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .eq("user_id", userId)
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      rows.push(...(data || []));
      if (!data || data.length < pageSize) return rows;
      offset += pageSize;
    }
  }

  // Builds and downloads a JSON backup containing the user's financial records.
  async function handleExport() {
    if (!userId) {
      setErrorMessage("Your account is not ready yet. Please try again.");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");

    try {
      const tables = {};
      for (const table of FINANCIAL_BACKUP_TABLES) {
        const rows = await loadAllRows(table.name);
        tables[table.name] = rows.map((row) => {
          const record = { ...row };
          delete record.user_id;
          return record;
        });
      }

      const backup = {
        format: "fintrack-financial-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        tables,
      };
      const file = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const downloadUrl = URL.createObjectURL(file);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = `fintrack-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      URL.revokeObjectURL(downloadUrl);

      const recordCount = Object.values(tables).reduce(
        (total, records) => total + records.length,
        0
      );
      setStatusMessage(
        `Backup downloaded with ${recordCount} financial records.`
      );
    } catch (error) {
      console.error("Error exporting financial backup:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not create the backup. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  // Validates a selected backup file and merges its records into the account.
  async function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!userId) {
      setErrorMessage("Your account is not ready yet. Please try again.");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setImportedCounts(null);
    let currentTableLabel = "backup file";

    try {
      const backup = JSON.parse(await file.text());
      if (
        backup?.format !== "fintrack-financial-backup" ||
        backup?.version !== 1 ||
        !backup.tables ||
        typeof backup.tables !== "object"
      ) {
        throw new Error(
          "This file is not a supported FinTrack financial backup."
        );
      }

      for (const table of FINANCIAL_BACKUP_TABLES) {
        const records = backup.tables[table.name];
        if (!Array.isArray(records)) {
          throw new Error(`The backup is missing the ${table.label} data.`);
        }
        if (
          records.some(
            (record) =>
              !record ||
              typeof record !== "object" ||
              Array.isArray(record)
          )
        ) {
          throw new Error(`The ${table.label} data is not valid.`);
        }
      }

      const totalRecords = FINANCIAL_BACKUP_TABLES.reduce(
        (total, table) => total + backup.tables[table.name].length,
        0
      );
      const confirmed = window.confirm(
        `Merge ${totalRecords} records from this backup into the signed-in account? Existing records will not be deleted.`
      );
      if (!confirmed) return;

      const importedCounts = {};
      for (const table of FINANCIAL_BACKUP_TABLES) {
        currentTableLabel = table.label;
        const records = backup.tables[table.name];
        importedCounts[table.name] = records.length;

        for (let offset = 0; offset < records.length; offset += 100) {
          const batch = records
            .slice(offset, offset + 100)
            .map((record) => ({ ...record, user_id: userId }));
          const { error } = await supabase
            .from(table.name)
            .upsert(batch, { onConflict: table.conflict });

          if (error) throw error;
        }
      }

      setImportedCounts(importedCounts);
      setStatusMessage(
        `Imported ${totalRecords} records. Reload the dashboard to see them.`
      );
    } catch (error) {
      console.error(`Error importing ${currentTableLabel}:`, error);
      setErrorMessage(
        `${
          error instanceof Error ? error.message : "The backup could not be imported."
        } Previously processed data may already be imported; you can safely retry this backup.`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-content income-content backup-content">
      <div className="income-welcome">
        <div>
          <span className="income-eyebrow">YOUR FINANCIAL DATA</span>
          <h2>Backup &amp; transfer</h2>
          <p>
            Save a copy of your finances or transfer them to another device.
          </p>
        </div>
        <span className="demo-label">ACCOUNT BACKUP</span>
      </div>

      <div className="backup-card-grid">
        <article className="dashboard-panel backup-card">
          <div className="backup-card-icon">
            <Icon type="backup" />
          </div>
          <h3>Download a backup</h3>
          <p>
            Export income, expenses, budgets, recurring bills, scheduled
            payments, and installment plans to a JSON file.
          </p>
          <button
            type="button"
            className="add-payment-button"
            onClick={handleExport}
            disabled={busy}
          >
            {busy ? "Working..." : "Download backup"}
          </button>
        </article>

        <article className="dashboard-panel backup-card">
          <div className="backup-card-icon">
            <Icon type="wallet" />
          </div>
          <h3>Restore on this device</h3>
          <p>
            Choose a FinTrack JSON backup. Its records will be merged into the
            account currently signed in, without deleting existing data.
          </p>
          <label className="add-payment-button backup-file-button">
            Choose backup file
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              disabled={busy}
              aria-label="Choose a FinTrack JSON backup"
            />
          </label>
        </article>
      </div>

      <article className="dashboard-panel backup-instructions">
        <div className="panel-heading">
          <div>
            <h3>Move your data to another device</h3>
            <p>Your backup file contains financial records, not your password.</p>
          </div>
          <Icon type="future" />
        </div>
        <ol>
          <li>Download the JSON backup on the device with your financial data.</li>
          <li>Transfer the file securely to the other device.</li>
          <li>Sign in to the same FinTrack account and choose the backup file.</li>
        </ol>
        <p className="backup-merge-note">
          Import merges records and keeps existing data. Re-importing the same
          backup updates matching records rather than creating duplicate copies.
        </p>
      </article>

      {statusMessage && (
        <div className="backup-status" role="status">
          <span>{statusMessage}</span>
          {importedCounts && (
            <button
              type="button"
              className="backup-refresh-button"
              onClick={() => window.location.reload()}
            >
              Reload dashboard
            </button>
          )}
        </div>
      )}
      {errorMessage && (
        <div className="backup-error" role="alert">
          {errorMessage}
        </div>
      )}
    </section>
  );
}

// Displays monthly budget usage and the form for setting its spending limit.
function BudgetManagement({
  budgetForm,
  setBudgetForm,
  monthlyBudget,
  monthlyExpenseTotal,
  remainingBudget,
  budgetProgress,
  onSaveBudget,
}) {
  return (
    <section className="dashboard-content income-content">
      <div className="income-welcome">
        <div>
          <span className="income-eyebrow">FINANCIAL PLANNING</span>
          <h2>Monthly budget</h2>
          <p>Set a spending limit and keep track of what remains.</p>
        </div>
        <span className="demo-label">BUDGET MANAGEMENT</span>
      </div>

      <article className="income-summary-card budget-summary-card">
        <div className="income-summary-icon">
          <Icon type="chart" />
        </div>
        <div>
          <span>Spent this month</span>
          <strong>
            {monthlyExpenseTotal.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </strong>
          <small>
            {monthlyBudget > 0
              ? `of ${monthlyBudget.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })} monthly limit`
              : "Set a limit to start tracking your budget"}
          </small>
        </div>
      </article>

      {monthlyBudget > 0 && (
        <article className="dashboard-panel budget-detail-panel">
          <div className="panel-heading">
            <div>
              <h3>Budget progress</h3>
              <p>Based on your expenses recorded this month.</p>
            </div>
            <Icon type="chart" />
          </div>
          <div
            className={`budget-progress ${
              remainingBudget < 0 ? "over-budget" : ""
            }`}
            role="progressbar"
            aria-label="Monthly budget used"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round(budgetProgress)}
          >
            <div style={{ width: `${budgetProgress}%` }} />
          </div>
          <div className="budget-footer">
            <span>
              {((monthlyExpenseTotal / monthlyBudget) * 100).toFixed(1)}% used
            </span>
            <strong className={remainingBudget < 0 ? "over-budget-text" : ""}>
              {remainingBudget.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}{" "}
              {remainingBudget < 0 ? "over budget" : "remaining"}
            </strong>
          </div>
        </article>
      )}

      <article className="dashboard-panel income-form-panel">
        <div className="income-panel-heading">
          <div>
            <h3>
              {monthlyBudget > 0 ? "Update monthly limit" : "Set monthly limit"}
            </h3>
            <p>This limit is used to measure your spending each month.</p>
          </div>
          <span className="income-plus">+</span>
        </div>
        <form className="income-form budget-form" onSubmit={onSaveBudget}>
          <div className="income-field">
            <label htmlFor="monthly-budget">Monthly spending limit (R$)</label>
            <input
              id="monthly-budget"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="e.g. 4000.00"
              value={budgetForm}
              onChange={(event) => setBudgetForm(event.target.value)}
              required
            />
          </div>
          <div className="income-form-actions">
            <button type="submit" className="add-income-button">
              Save monthly limit
            </button>
          </div>
        </form>
      </article>
    </section>
  );
}

// Manages installment purchases, payment schedules, and payment status.
 function InstallmentManagement({
  purchases,
  setPurchases,
  today,
  userId,
  }) {
  // Creates the initial values for the installment purchase form.
  const createEmptyForm = () => ({
    description: "",
    totalAmount: "",
    installmentsCount: "2",
    firstPaymentDate: today,
    paymentMethod: "Credit card",
  });
  const [purchaseForm, setPurchaseForm] = useState(createEmptyForm);
  const [editingPurchaseId, setEditingPurchaseId] = useState(null);

  //==========================================
// Load Installment Purchases from Supabase
//==========================================
React.useEffect(() => {
  if (!userId) return;

  // Loads installment purchases and associates each purchase with its payments.
  async function loadInstallmentPurchases() {
    try {
      // Load the installment purchases.
      const { data: purchasesData, error: purchasesError } = await supabase
        .from("installment_purchases")
        .select("*")
        .eq("user_id", userId)
        .order("purchase_date", { ascending: false });

      if (purchasesError) throw purchasesError;

      // Load the individual installment payments.
      const { data: paymentsData, error: paymentsError } = await supabase
        .from("installment_payments")
        .select("*")
        .eq("user_id", userId)
        .order("installment_number", { ascending: true });

      if (paymentsError) throw paymentsError;

      // Associate each payment with its corresponding purchase.
      const formattedPurchases = (purchasesData || []).map((purchase) => {
        const purchasePayments = (paymentsData || []).filter(
          (payment) => payment.purchase_id === purchase.id
        );

        return {
          id: purchase.id,
          description: purchase.description,
          totalAmount: Number(purchase.total_amount),
          installmentsCount: purchase.installment_count,
          firstPaymentDate: purchasePayments.length
            ? purchasePayments.sort(
                (a, b) => a.installment_number - b.installment_number
              )[0].due_date
            : purchase.purchase_date,
          paymentMethod: purchase.payment_method,
          paidInstallments: purchasePayments
            .filter((payment) => payment.is_paid)
            .map((payment) => payment.installment_number),
        };
      });

      setPurchases(formattedPurchases);
    } catch (error) {
      console.error("Error loading installment purchases:", error);
      alert(error.message);
    }
  }

  loadInstallmentPurchases();
}, [userId, setPurchases]);

  // Formats a numeric value as Brazilian currency.
  const formatCurrency = (value) =>
    Number(value).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  // Adds months to a date while keeping the day within the target month.
  function addMonths(dateString, monthsToAdd) {
    const [year, month, day] = dateString.split("-").map(Number);
    const targetMonth = month - 1 + monthsToAdd;
    const targetYear = year + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    const safeDay = Math.min(day, lastDay);
    return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(
      safeDay
    ).padStart(2, "0")}`;
  }

  // Splits a purchase total into dated installments, preserving cent values.
  function buildInstallments(purchase) {
    const count = Number(purchase.installmentsCount);
    const totalCents = Math.round(Number(purchase.totalAmount) * 100);
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents - baseCents * count;

    return Array.from({ length: count }, (_, index) => ({
      number: index + 1,
      amount: (baseCents + (index < remainder ? 1 : 0)) / 100,
      date: addMonths(purchase.firstPaymentDate, index),
      paid: (purchase.paidInstallments || []).includes(index + 1),
    }));
  }

  const allInstallments = purchases
    .flatMap((purchase) =>
      buildInstallments(purchase).map((installment) => ({
        ...installment,
        purchaseId: purchase.id,
        description: purchase.description,
        paymentMethod: purchase.paymentMethod,
        installmentsCount: Number(purchase.installmentsCount),
      }))
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const pendingInstallments = allInstallments.filter((item) => !item.paid);
  const pendingAmount = pendingInstallments.reduce(
    (total, item) => total + item.amount,
    0
  );
  const nextInstallment = pendingInstallments.find((item) => item.date >= today);

  // Clears the purchase form and exits edit mode.
  function resetForm() {
    setPurchaseForm(createEmptyForm());
    setEditingPurchaseId(null);
  }

  // Creates or updates a purchase and synchronizes its payment schedule.
  async function handleSavePurchase(event) {
  event.preventDefault();

  if (!userId) {
    alert("User not authenticated.");
    return;
  }

  const count = Number(purchaseForm.installmentsCount);
  const total = Number(purchaseForm.totalAmount);

  if (
    !Number.isInteger(count) ||
    count < 2 ||
    count > 48 ||
    total <= 0 ||
    !purchaseForm.description.trim() ||
    !purchaseForm.firstPaymentDate
  ) {
    alert("Please check the purchase information.");
    return;
  }

  const purchaseData = {
    user_id: userId,
    description: purchaseForm.description.trim(),
    total_amount: total,
    installment_count: count,
    payment_method: purchaseForm.paymentMethod,
    purchase_date: purchaseForm.firstPaymentDate,
  };

  try {
    let purchaseId;
    let previousPaidInstallments = [];

    if (editingPurchaseId) {
      
      const { data: previousPayments, error: paymentsLoadError } =
        await supabase
          .from("installment_payments")
          .select("installment_number, is_paid, paid_at")
          .eq("purchase_id", editingPurchaseId)
          .eq("user_id", userId);

      if (paymentsLoadError) throw paymentsLoadError;

      previousPaidInstallments = previousPayments || [];
      purchaseId = editingPurchaseId;

      
      const { error: purchaseError } = await supabase
        .from("installment_purchases")
        .update(purchaseData)
        .eq("id", purchaseId)
        .eq("user_id", userId);

      if (purchaseError) throw purchaseError;
    } else {
     
      const { data: newPurchase, error: purchaseError } = await supabase
        .from("installment_purchases")
        .insert(purchaseData)
        .select()
        .single();

      if (purchaseError) throw purchaseError;

      purchaseId = newPurchase.id;
    }

    
    const paidNumbers = previousPaidInstallments
      .filter((payment) => payment.is_paid)
      .map((payment) => payment.installment_number);

    const schedule = buildInstallments({
      ...purchaseForm,
      totalAmount: total,
      installmentsCount: count,
      paidInstallments: paidNumbers,
    });

    
    const paymentRows = schedule.map((installment) => {
      const previousPayment = previousPaidInstallments.find(
        (payment) => payment.installment_number === installment.number
      );

      return {
        user_id: userId,
        purchase_id: purchaseId,
        installment_number: installment.number,
        amount: installment.amount,
        due_date: installment.date,
        is_paid: previousPayment?.is_paid || false,
        paid_at: previousPayment?.is_paid
          ? previousPayment.paid_at
          : null,
      };
    });

  
    const { error: savePaymentsError } = await supabase
      .from("installment_payments")
      .upsert(paymentRows, {
        onConflict: "purchase_id,installment_number",
      });

    if (savePaymentsError) throw savePaymentsError;

  
    const { error: deleteExtraError } = await supabase
      .from("installment_payments")
      .delete()
      .eq("purchase_id", purchaseId)
      .eq("user_id", userId)
      .gt("installment_number", count);

    if (deleteExtraError) throw deleteExtraError;

    const updatedPurchase = {
      id: purchaseId,
      description: purchaseForm.description.trim(),
      totalAmount: total,
      installmentsCount: count,
      firstPaymentDate: purchaseForm.firstPaymentDate,
      paymentMethod: purchaseForm.paymentMethod,
      paidInstallments: paidNumbers.filter((number) => number <= count),
    };

    if (editingPurchaseId) {
      setPurchases((previous) =>
        previous.map((purchase) =>
          purchase.id === purchaseId ? updatedPurchase : purchase
        )
      );
    } else {
      setPurchases((previous) => [...previous, updatedPurchase]);
    }

    resetForm();

    alert(
      editingPurchaseId
        ? "Purchase updated successfully!"
        : "Purchase and installments saved successfully!"
    );
  } catch (error) {
    console.error("Error saving installment purchase:", error);
    alert(error.message);
  }
  
}


  // Loads a purchase into the form so its details can be edited.
  function handleEditPurchase(purchase) {
    setPurchaseForm({
      description: purchase.description,
      totalAmount: String(purchase.totalAmount),
      installmentsCount: String(purchase.installmentsCount),
      firstPaymentDate: purchase.firstPaymentDate,
      paymentMethod: purchase.paymentMethod || "Credit card",
    });

    setEditingPurchaseId(purchase.id);
  }

  // Confirms and deletes a purchase and its associated payments.
  async function handleDeletePurchase(purchaseId) {
    if (
      !window.confirm(
        "Delete this installment purchase and all its scheduled payments?"
      )
    ) {
      return;
    }

    if (!userId) {
      alert("User not authenticated.");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("installment_purchases")
        .delete()
        .eq("id", purchaseId)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Purchase not found or you do not have permission to delete it."
        );
      }

      setPurchases((previous) =>
        previous.filter((purchase) => purchase.id !== purchaseId)
      );

      if (editingPurchaseId === purchaseId) {
        resetForm();
      }

      alert("Purchase deleted successfully!");
    } catch (error) {
      console.error("Error deleting installment purchase:", error);
      alert(error.message);
    }
  }

  // Marks an installment as paid or reverts its paid status.
  async function toggleInstallmentPaid(purchaseId, installmentNumber) {
    if (!userId) {
      alert("User not authenticated.");
      return;
    }

    const purchase = purchases.find(
      (item) => item.id === purchaseId
    );

    if (!purchase) {
      alert("Purchase not found.");
      return;
    }

    const isCurrentlyPaid = (
      purchase.paidInstallments || []
    ).includes(installmentNumber);

    const newPaidStatus = !isCurrentlyPaid;

    try {
      const { data, error } = await supabase
        .from("installment_payments")
        .update({
          is_paid: newPaidStatus,
          paid_at: newPaidStatus
            ? new Date().toISOString()
            : null,
        })
        .eq("purchase_id", purchaseId)
        .eq("installment_number", installmentNumber)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Installment not found. Please reload and try again."
        );
      }

      setPurchases((previous) =>
        previous.map((item) => {
          if (item.id !== purchaseId) return item;

          const paid = new Set(item.paidInstallments || []);

          if (newPaidStatus) {
            paid.add(installmentNumber);
          } else {
            paid.delete(installmentNumber);
          }

          return {
            ...item,
            paidInstallments: [...paid],
          };
        })
      );

    } catch (error) {
      console.error("Error updating installment payment:", error);
      alert(error.message);
    }
  }


  return (
    <section className="dashboard-content income-content installment-content">
      <div className="income-welcome">
        <div>
          <span className="income-eyebrow">FINANCIAL PLANNING</span>
          <h2>Manage your installments</h2>
          <p>Register purchases and keep track of payments across future months.</p>
        </div>
        <span className="demo-label">INSTALLMENT MANAGEMENT</span>
      </div>

      <div className="installment-summary-grid">
        <article className="installment-summary-card installment-summary-primary">
          <div className="installment-summary-icon">
            <Icon type="installments" />
          </div>
          <div>
            <span>Pending amount</span>
            <strong>{formatCurrency(pendingAmount)}</strong>
            <small>{pendingInstallments.length} payments remaining</small>
          </div>
        </article>
        <article className="installment-summary-card">
          <div className="installment-summary-icon">
            <Icon type="receipt" />
          </div>
          <div>
            <span>Registered purchases</span>
            <strong>{purchases.length}</strong>
            <small>Installment purchases</small>
          </div>
        </article>
        <article className="installment-summary-card">
          <div className="installment-summary-icon">
            <Icon type="calendar" />
          </div>
          <div>
            <span>Next payment</span>
            <strong>
              {nextInstallment ? formatCurrency(nextInstallment.amount) : formatCurrency(0)}
            </strong>
            <small>
              {nextInstallment
                ? new Date(`${nextInstallment.date}T12:00:00`).toLocaleDateString("pt-BR")
                : "No pending payments"}
            </small>
          </div>
        </article>
      </div>

      <article className="dashboard-panel income-form-panel">
        <div className="income-panel-heading">
          <div>
            <h3>{editingPurchaseId ? "Edit Purchase" : "Register an Installment Purchase"}</h3>
            <p>Enter the purchase details to automatically calculate each payment.</p>
          </div>
          <span className="installment-plus">{editingPurchaseId ? "✎" : "+"}</span>
        </div>
        <form className="income-form" onSubmit={handleSavePurchase}>
          <div className="income-field installment-field-wide">
            <label htmlFor="installment-description">Purchase description</label>
            <input
              id="installment-description"
              type="text"
              placeholder="e.g. Laptop, smartphone, furniture"
              value={purchaseForm.description}
              onChange={(event) =>
                setPurchaseForm({ ...purchaseForm, description: event.target.value })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="installment-total">Total purchase amount (R$)</label>
            <input
              id="installment-total"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={purchaseForm.totalAmount}
              onChange={(event) =>
                setPurchaseForm({ ...purchaseForm, totalAmount: event.target.value })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="installment-count">Number of installments</label>
            <select
              id="installment-count"
              value={purchaseForm.installmentsCount}
              onChange={(event) =>
                setPurchaseForm({ ...purchaseForm, installmentsCount: event.target.value })
              }
            >
              {Array.from({ length: 47 }, (_, index) => index + 2).map((count) => (
                <option key={count} value={count}>
                  {count} installments
                </option>
              ))}
            </select>
          </div>
          <div className="income-field">
            <label htmlFor="installment-first-date">First payment date</label>
            <input
              id="installment-first-date"
              type="date"
              value={purchaseForm.firstPaymentDate}
              onChange={(event) =>
                setPurchaseForm({ ...purchaseForm, firstPaymentDate: event.target.value })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="installment-method">Payment method</label>
            <select
              id="installment-method"
              value={purchaseForm.paymentMethod}
              onChange={(event) =>
                setPurchaseForm({ ...purchaseForm, paymentMethod: event.target.value })
              }
              required
            >
              <option value="Credit card">Credit card</option>
              <option value="Store financing">Store financing</option>
              <option value="Other">Other</option>
            </select>
          </div>
          {purchaseForm.totalAmount && Number(purchaseForm.totalAmount) > 0 && (
            <div className="installment-calculation">
              <span>Estimated installment amount</span>
              <strong>
                {formatCurrency(
                  Math.round(
                    (Number(purchaseForm.totalAmount) * 100) /
                      Number(purchaseForm.installmentsCount)
                  ) / 100
                )}
              </strong>
              <small>
                {purchaseForm.installmentsCount} payments · Total{" "}
                {formatCurrency(purchaseForm.totalAmount)}
              </small>
            </div>
          )}
          <div className="income-form-actions expense-form-actions">
            {editingPurchaseId && (
              <button type="button" className="cancel-expense-button" onClick={resetForm}>
                Cancel
              </button>
            )}
            <button type="submit" className="add-installment-button">
              {editingPurchaseId ? "Save Changes" : "+ Add Purchase"}
            </button>
          </div>
        </form>
      </article>

      <article className="dashboard-panel income-records-panel">
        <div className="income-panel-heading">
          <div>
            <h3>Scheduled Installments</h3>
            <p>Review upcoming payments and mark installments as paid.</p>
          </div>
          <Icon type="calendar" />
        </div>
        {allInstallments.length ? (
          <div className="installment-schedule-list">
            {allInstallments.map((item) => {
              const status = item.paid
                ? "Paid"
                : item.date < today
                ? "Overdue"
                : item.date === today
                ? "Due today"
                : "Upcoming";
              return (
                <div
                  className={`installment-schedule-item ${item.paid ? "is-paid" : ""}`}
                  key={`${item.purchaseId}-${item.number}`}
                >
                  <div className="installment-record-icon">
                    <Icon type="installments" />
                  </div>
                  <div className="income-record-info">
                    <strong>{item.description}</strong>
                    <span>
                      Installment {item.number} of {item.installmentsCount} ·{" "}
                      {item.paymentMethod} ·{" "}
                      {new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                  <div className="installment-record-details">
                    <strong>{formatCurrency(item.amount)}</strong>
                    <span
                      className={`installment-status ${status
                        .toLowerCase()
                        .replaceAll(" ", "-")}`}
                    >
                      {status}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="installment-paid-button"
                    onClick={() => toggleInstallmentPaid(item.purchaseId, item.number)}
                  >
                    {item.paid ? "Undo" : "Mark paid"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="income-empty-state">
            <Icon type="installments" />
            <h4>No installment purchases yet</h4>
            <p>Your registered purchases and scheduled payments will appear here.</p>
          </div>
        )}
      </article>

      {purchases.length > 0 && (
        <article className="dashboard-panel income-records-panel">
          <div className="income-panel-heading">
            <div>
              <h3>Your Purchases</h3>
              <p>Edit or remove a purchase and its payment schedule.</p>
            </div>
            <Icon type="receipt" />
          </div>
          <div className="installment-purchase-list">
            {purchases.map((purchase) => {
              const schedule = buildInstallments(purchase);
              const paidCount = schedule.filter((item) => item.paid).length;
              return (
                <div className="installment-purchase-item" key={purchase.id}>
                  <div className="income-record-info">
                    <strong>{purchase.description}</strong>
                    <span>
                      {purchase.paymentMethod} · {purchase.installmentsCount} installments ·{" "}
                      {paidCount} paid
                    </span>
                  </div>
                  <strong className="installment-purchase-total">
                    {formatCurrency(purchase.totalAmount)}
                  </strong>
                  <div className="expense-record-actions">
                    <button type="button" onClick={() => handleEditPurchase(purchase)}>
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDeletePurchase(purchase.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      )}
    </section>
  );
}


// Displays, creates, edits, and deletes scheduled payments.
function UpcomingPaymentsManagement({
  payments,
  setPayments,
  recurringExpenses,
  today,
  userId,
}) {
  // Creates the initial values for the scheduled payment form.
  const createEmptyForm = () => ({
    description: "",
    amount: "",
    date: today,
    paymentMethod: "",
  });

  const [paymentForm, setPaymentForm] = useState(createEmptyForm);
  const [editingPaymentId, setEditingPaymentId] = useState(null);

  // Clears the payment form and exits edit mode.
  function resetForm() {
    setPaymentForm(createEmptyForm());
    setEditingPaymentId(null);
  }

  // Loads a scheduled payment into the form for editing.
  function handleEditPayment(payment) {
    setPaymentForm({
      description: payment.description,
      amount: String(payment.amount),
      date: payment.date,
      paymentMethod: payment.paymentMethod || "",
    });

    setEditingPaymentId(payment.id);
  }

  // Creates a scheduled payment or saves changes to the selected payment.
  async function handleSavePayment(event) {
    event.preventDefault();

    if (!userId) {
      alert("User not authenticated.");
      return;
    }

    const amount = Number(paymentForm.amount);

    if (
      !paymentForm.description.trim() ||
      amount <= 0 ||
      !paymentForm.date
    ) {
      alert("Please check the payment information.");
      return;
    }

    const paymentData = {
      user_id: userId,
      description: paymentForm.description.trim(),
      amount,
      due_date: paymentForm.date,
      payment_method: paymentForm.paymentMethod || null,
    };

    try {
      if (editingPaymentId) {
        const { data, error } = await supabase
          .from("scheduled_payments")
          .update(paymentData)
          .eq("id", editingPaymentId)
          .eq("user_id", userId)
          .select()
          .single();

        if (error) throw error;

        const updatedPayment = {
          ...data,
          date: data.due_date,
          paymentMethod: data.payment_method || "",
        };

        setPayments((previous) =>
          previous.map((payment) =>
            payment.id === editingPaymentId
              ? updatedPayment
              : payment
          )
        );

        alert("Payment updated successfully!");
      } else {
        const { data, error } = await supabase
          .from("scheduled_payments")
          .insert(paymentData)
          .select()
          .single();

        if (error) throw error;

        const newPayment = {
          ...data,
          date: data.due_date,
          paymentMethod: data.payment_method || "",
        };

        setPayments((previous) => [...previous, newPayment]);

        alert("Payment saved successfully!");
      }

      resetForm();
    } catch (error) {
      console.error("Error saving scheduled payment:", error);
      alert(error.message);
    }
  }

  // Confirms and deletes a scheduled payment.
  async function handleDeletePayment(paymentId) {
    if (!window.confirm("Delete this scheduled payment?")) {
      return;
    }

    if (!userId) {
      alert("User not authenticated.");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("scheduled_payments")
        .delete()
        .eq("id", paymentId)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error("Payment not found or you do not have permission to delete it.");
      }

      setPayments((previous) =>
        previous.filter((payment) => payment.id !== paymentId)
      );

      if (editingPaymentId === paymentId) {
        resetForm();
      }

      alert("Payment deleted successfully!");
    } catch (error) {
      console.error("Error deleting scheduled payment:", error);
      alert(error.message);
    }
  }

  // Combines scheduled and recurring payments in due-date order.
  const sortedPayments = [
    ...payments,
    ...recurringExpenses.map((expense) => ({
      ...expense,
      date: expense.nextDueDate,
      isRecurring: true,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="dashboard-content income-content">
      <div className="income-welcome">
        <div>
          <span className="income-eyebrow">FINANCIAL PLANNING</span>
          <h2>Upcoming payments</h2>
          <p>Schedule future payments so you can prepare ahead.</p>
        </div>
        <span className="demo-label">PAYMENT SCHEDULE</span>
      </div>

      <article className="dashboard-panel income-form-panel">
        <div className="income-panel-heading">
          <div>
            <h3>{editingPaymentId ? "Edit Payment" : "Schedule a Payment"}</h3>
            <p>
              {editingPaymentId
                ? "Update the scheduled payment details."
                : "Add a future payment to your schedule."}
            </p>
          </div>
          <span className="payment-plus">{editingPaymentId ? "✎" : "+"}</span>
        </div>

        <form className="income-form" onSubmit={handleSavePayment}>
          <div className="income-field">
            <label htmlFor="scheduled-payment-description">Description</label>
            <input
              id="scheduled-payment-description"
              type="text"
              placeholder="e.g. Electricity bill"
              value={paymentForm.description}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  description: event.target.value,
                })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="scheduled-payment-amount">Amount (R$)</label>
            <input
              id="scheduled-payment-amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={paymentForm.amount}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  amount: event.target.value,
                })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="scheduled-payment-date">Payment date</label>
            <input
              id="scheduled-payment-date"
              type="date"
              value={paymentForm.date}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  date: event.target.value,
                })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="scheduled-payment-method">Payment method</label>
            <select
              id="scheduled-payment-method"
              value={paymentForm.paymentMethod}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  paymentMethod: event.target.value,
                })
              }
              required
            >
              <option value="">Select a payment method</option>
              <option value="Credit card">Credit card</option>
              <option value="Debit card">Debit card</option>
              <option value="Cash">Cash</option>
              <option value="Pix">Pix</option>
              <option value="Bank transfer">Bank transfer</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="income-form-actions expense-form-actions">
            {editingPaymentId && (
              <button
                type="button"
                className="cancel-expense-button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}

            <button type="submit" className="add-payment-button">
              {editingPaymentId ? "Save Changes" : "+ Schedule Payment"}
            </button>
          </div>
        </form>
      </article>

      <article className="dashboard-panel income-records-panel">
        <div className="income-panel-heading">
          <div>
            <h3>Scheduled Payments</h3>
            <p>Your upcoming and overdue planned payments.</p>
          </div>
          <Icon type="calendar" />
        </div>

        {sortedPayments.length > 0 ? (
          <div className="income-record-list">
            {sortedPayments.map((payment) => {
              const status =
                payment.date < today
                  ? "Overdue"
                  : payment.date === today
                  ? "Due today"
                  : "Upcoming";

              return (
                <div className="payment-record" key={payment.id}>
                  <div className="payment-record-icon">
                    <Icon type="calendar" />
                  </div>

                  <div className="income-record-info">
                    <strong>{payment.description}</strong>
                    <span>
                      {payment.paymentMethod} ·{" "}
                      {new Date(`${payment.date}T12:00:00`).toLocaleDateString("pt-BR")}
                    </span>
                  </div>

                  <div className="payment-record-status">
                    <span
                      className={`payment-status ${status
                        .toLowerCase()
                        .replace(" ", "-")}`}
                    >
                      {status}
                    </span>

                    <strong className="payment-record-amount">
                      {Number(payment.amount).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </strong>
                  </div>

                  {payment.isRecurring ? (
                    <span className="recurring-payment-label">Monthly</span>
                  ) : (
                    <div className="expense-record-actions">
                      <button
                        type="button"
                        onClick={() => handleEditPayment(payment)}
                        aria-label={`Edit ${payment.description}`}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePayment(payment.id)}
                        aria-label={`Delete ${payment.description}`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="income-empty-state">
            <Icon type="calendar" />
            <h4>No payments scheduled yet</h4>
            <p>Scheduled payments will appear here.</p>
          </div>
        )}
      </article>
    </section>
  );
}


// Displays and manages recurring expense schedules and their duration.
function RecurringExpensesManagement({
  recurringExpenses,
  setRecurringExpenses,
  today,
  userId,
}) {
  // Creates the initial values for the recurring expense form.
  const createEmptyForm = () => ({
    description: "",
    amount: "",
    category: "",
    nextDueDate: today,
    totalOccurrences: "",
    dayOfMonth: Number(today.slice(-2)),
    paymentMethod: "",
  });
  const [recurringForm, setRecurringForm] = useState(createEmptyForm);
  const [editingRecurringId, setEditingRecurringId] = useState(null);
  const activeRecurringExpenses = recurringExpenses.filter(
    (expense) => !isRecurringExpenseComplete(expense)
  );
  const monthlyTotal = activeRecurringExpenses.reduce(
    (total, expense) => total + Number(expense.amount),
    0
  );
  const sortedRecurringExpenses = [...recurringExpenses].sort((a, b) =>
    a.nextDueDate.localeCompare(b.nextDueDate)
  );

  // Clears the recurring expense form and exits edit mode.
  function resetForm() {
    setRecurringForm(createEmptyForm());
    setEditingRecurringId(null);
  }

  // Creates or updates a monthly recurring expense schedule.
  async function handleSaveRecurringExpense(event) {
  event.preventDefault();

  if (!userId) {
    alert("User not authenticated.");
    return;
  }

  const totalOccurrences = recurringForm.totalOccurrences
    ? Number(recurringForm.totalOccurrences)
    : null;

  const expenseData = {
    user_id: userId,
    description: recurringForm.description.trim(),
    amount: Number(recurringForm.amount),
    category: recurringForm.category,
    payment_method: recurringForm.paymentMethod,
    frequency: "monthly",
    next_due_date: recurringForm.nextDueDate,
    total_occurrences: totalOccurrences,
    day_of_month: Number(recurringForm.dayOfMonth),
    is_active: true,
  };

  try {
    if (editingRecurringId) {
      const { data, error } = await supabase
        .from("recurring_expenses")
        .update(expenseData)
        .eq("id", editingRecurringId)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) throw error;

      const formattedExpense = {
        ...data,
        nextDueDate: data.next_due_date,
        totalOccurrences: data.total_occurrences,
        occurrencesCreated: data.occurrences_created,
        dayOfMonth: data.day_of_month,
        paymentMethod: data.payment_method,
      };

      setRecurringExpenses((previousExpenses) =>
        previousExpenses.map((expense) =>
          expense.id === editingRecurringId ? formattedExpense : expense
        )
      );
    } else {
      const { data, error } = await supabase
        .from("recurring_expenses")
        .insert({
          ...expenseData,
          occurrences_created: 0,
        })
        .select()
        .single();

      if (error) throw error;

      setRecurringExpenses((previousExpenses) => [
        ...previousExpenses,
        {
          ...data,
          nextDueDate: data.next_due_date,
          totalOccurrences: data.total_occurrences,
          occurrencesCreated: data.occurrences_created,
          dayOfMonth: data.day_of_month,
          paymentMethod: data.payment_method,
        },
      ]);
    }

    resetForm();
  } catch (error) {
    console.error("Error saving recurring expense:", error);
    alert(error.message);
  }
}

  // Loads a recurring expense into the form for editing.
  function handleEditRecurringExpense(expense) {
    setRecurringForm({
      description: expense.description,
      amount: expense.amount,
      category: expense.category,
      nextDueDate: expense.nextDueDate,
      totalOccurrences: expense.totalOccurrences
        ? String(expense.totalOccurrences)
        : "",
      dayOfMonth: expense.dayOfMonth || Number(expense.nextDueDate.slice(-2)),
      paymentMethod: expense.paymentMethod,
    });
    setEditingRecurringId(expense.id);
    document.getElementById("recurring-expense-description")?.focus();
  }

  // Deletes a recurring schedule while preserving expenses already generated.
  async function handleDeleteRecurringExpense(expenseId) {
  if (
    !window.confirm(
      "Excluir esta despesa recorrente? As despesas já geradas serão mantidas no seu histórico."
    )
  ) {
    return;
  }

  if (!userId) {
    alert("Usuário não autenticado.");
    return;
  }

  try {
    const { error: expensesError } = await supabase
      .from("expenses")
      .update({ recurring_expense_id: null })
      .eq("recurring_expense_id", expenseId)
      .eq("user_id", userId);

    if (expensesError) throw expensesError;

    const { error: recurringError } = await supabase
      .from("recurring_expenses")
      .delete()
      .eq("id", expenseId)
      .eq("user_id", userId);

    if (recurringError) throw recurringError;

    setRecurringExpenses((previousExpenses) =>
      previousExpenses.filter((expense) => expense.id !== expenseId)
    );

    if (editingRecurringId === expenseId) {
      resetForm();
    }
  } catch (error) {
    console.error("Error deleting recurring expense:", error);
    alert(error.message);
  }
}

  return (
    <section className="dashboard-content income-content recurring-content">
      <div className="income-welcome">
        <div>
          <span className="income-eyebrow">FINANCIAL PLANNING</span>
          <h2>Recurring expenses</h2>
          <p>
            Organize repeated bills and let FinTrack record each monthly
            expense for you.
          </p>
        </div>
        <span className="demo-label">MONTHLY EXPENSES</span>
      </div>

      <div className="recurring-summary-grid">
        <article className="income-summary-card recurring-summary-card">
          <div className="income-summary-icon">
            <Icon type="repeat" />
          </div>
          <div>
            <span>Monthly commitments</span>
            <strong>
              {monthlyTotal.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </strong>
            <small>
              {activeRecurringExpenses.length} active recurring{" "}
              {activeRecurringExpenses.length === 1 ? "expense" : "expenses"}
            </small>
          </div>
        </article>
        <article className="dashboard-panel recurring-info-card">
          <Icon type="calendar" />
          <div>
            <strong>Automatic monthly tracking</strong>
            <p>
              On each due date, an expense is added to your records and budget
              totals automatically.
            </p>
          </div>
        </article>
      </div>

      <article className="dashboard-panel income-form-panel">
        <div className="income-panel-heading">
          <div>
            <h3>
              {editingRecurringId ? "Edit Recurring Expense" : "Add Recurring Expense"}
            </h3>
            <p>
              {editingRecurringId
                ? "Update the amount, duration, or next due date."
                : "Register a bill that repeats each month."}
            </p>
          </div>
          <span className="recurring-plus">{editingRecurringId ? "✎" : "+"}</span>
        </div>

        <form className="income-form" onSubmit={handleSaveRecurringExpense}>
          <div className="income-field">
            <label htmlFor="recurring-expense-description">Description</label>
            <input
              id="recurring-expense-description"
              type="text"
              placeholder="e.g. Rent or streaming subscription"
              value={recurringForm.description}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  description: event.target.value,
                })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="recurring-expense-amount">Amount (R$)</label>
            <input
              id="recurring-expense-amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={recurringForm.amount}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  amount: event.target.value,
                })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="recurring-expense-category">Category</label>
            <select
              id="recurring-expense-category"
              value={recurringForm.category}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  category: event.target.value,
                })
              }
              required
            >
              <option value="">Select a category</option>
              <option value="Housing">Housing</option>
              <option value="Food">Food</option>
              <option value="Transportation">Transportation</option>
              <option value="Health">Health</option>
              <option value="Education">Education</option>
              <option value="Entertainment">Entertainment</option>
              <option value="Shopping">Shopping</option>
              <option value="Bills">Bills</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="income-field">
            <label htmlFor="recurring-expense-due-date">Next due date</label>
            <input
              id="recurring-expense-due-date"
              type="date"
              min={today}
              value={recurringForm.nextDueDate}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  nextDueDate: event.target.value,
                  dayOfMonth: Number(event.target.value.slice(-2)),
                })
              }
              required
            />
          </div>
          <div className="income-field">
            <label htmlFor="recurring-expense-occurrences">
              Total monthly payments
            </label>
            <input
              id="recurring-expense-occurrences"
              type="number"
              min="1"
              step="1"
              placeholder="Leave blank for ongoing"
              value={recurringForm.totalOccurrences}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  totalOccurrences: event.target.value,
                })
              }
            />
            <small className="recurring-field-hint">
              Optional. Includes the first payment; leave blank for no end date.
            </small>
          </div>
          <div className="income-field">
            <label htmlFor="recurring-expense-payment-method">
              Payment method
            </label>
            <select
              id="recurring-expense-payment-method"
              value={recurringForm.paymentMethod}
              onChange={(event) =>
                setRecurringForm({
                  ...recurringForm,
                  paymentMethod: event.target.value,
                })
              }
              required
            >
              <option value="">Select a payment method</option>
              <option value="Credit card">Credit card</option>
              <option value="Debit card">Debit card</option>
              <option value="Cash">Cash</option>
              <option value="Pix">Pix</option>
              <option value="Bank transfer">Bank transfer</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="income-form-actions expense-form-actions">
            {editingRecurringId && (
              <button
                type="button"
                className="cancel-expense-button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
            <button type="submit" className="add-income-button">
             {editingRecurringId ? "Save Changes" : "+ Add Recurring Expense"}
            </button>
          </div>
        </form>
      </article>

      <article className="dashboard-panel income-records-panel">
        <div className="income-panel-heading">
          <div>
            <h3>Your Recurring Expenses</h3>
            <p>Monthly obligations registered in FinTrack.</p>
          </div>
          <Icon type="repeat" />
        </div>

        {sortedRecurringExpenses.length > 0 ? (
          <div className="income-record-list">
            {sortedRecurringExpenses.map((expense) => {
              const isComplete = isRecurringExpenseComplete(expense);
              const totalOccurrences = Number(expense.totalOccurrences) || null;
              const occurrencesCreated = Number(expense.occurrencesCreated || 0);

              return (
              <div className="recurring-record" key={expense.id}>
                <div className="recurring-record-icon">
                  <Icon type="repeat" />
                </div>
                <div className="income-record-info">
                  <strong>{expense.description}</strong>
                  <span>
                    {expense.category} · {expense.paymentMethod} · Monthly
                  </span>
                  <span className="recurring-next-date">
                    {isComplete
                      ? `Completed · ${totalOccurrences} of ${totalOccurrences} payments`
                      : `Next due ${new Date(
                          `${expense.nextDueDate}T12:00:00`
                        ).toLocaleDateString("pt-BR")}${
                          totalOccurrences
                            ? ` · ${occurrencesCreated} of ${totalOccurrences} payments made`
                            : ""
                        }`}
                  </span>
                </div>
                <strong className="recurring-record-amount">
                  {Number(expense.amount).toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </strong>
                <div className="expense-record-actions">
                  <button
                    type="button"
                    onClick={() => handleEditRecurringExpense(expense)}
                    aria-label={`Edit ${expense.description}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecurringExpense(expense.id)}
                    aria-label={`Delete ${expense.description} recurring expense`}
                  >
                    Delete
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        ) : (
          <div className="income-empty-state">
            <Icon type="repeat" />
            <h4>No recurring expenses yet</h4>
            <p>
              Add rent, subscriptions, or bills to keep track of them here.
            </p>
          </div>
        )}
      </article>
    </section>
  );
}

//====================================================
// EXPENSE MANAGEMENT COMPONENT  
//====================================================

// Displays expense totals and supports creating, editing, and deleting expenses.
function ExpenseManagement({ expenses, setExpenses, userId }) {
  // Creates the initial values for the expense form.
  const createEmptyForm = () => ({
    amount: "",
    description: "",
    category: "",
    date: new Date().toISOString().slice(0, 10),
    paymentMethod: "",
  });

  const [expenseForm, setExpenseForm] = useState(createEmptyForm);
  const [editingExpenseId, setEditingExpenseId] = useState(null);

  const totalExpenses = expenses.reduce(
    (total, expense) => total + Number(expense.amount),
    0
  );

  // Clears the expense form and exits edit mode.
  function resetForm() {
    setExpenseForm(createEmptyForm());
    setEditingExpenseId(null);
  }
  
  // Creates a new expense or saves changes to the selected expense.
  async function handleSaveExpense(event) {
    event.preventDefault();

    if (!userId) {
      alert("User not authenticated.");
      return;
    }

    const expenseData = {
      user_id: userId,
      description: expenseForm.description,
      amount: Number(expenseForm.amount),
      category: expenseForm.category || null,
      date: expenseForm.date,
      payment_method: expenseForm.paymentMethod,
    };

    try {
      if (editingExpenseId) {
        const { data, error } = await supabase
          .from("expenses")
          .update(expenseData)
          .eq("id", editingExpenseId)
          .eq("user_id", userId)
          .select()
          .single();

        if (error) throw error;

        setExpenses((previousExpenses) =>
          previousExpenses.map((expense) =>
            expense.id === editingExpenseId
              ? { ...data, paymentMethod: data.payment_method }
              : expense
          )
        );
      } else {
        const { data, error } = await supabase
          .from("expenses")
          .insert(expenseData)
          .select()
          .single();

        if (error) throw error;

        setExpenses((previousExpenses) => [
          { ...data, paymentMethod: data.payment_method },
          ...previousExpenses,
        ]);
      }

      resetForm();
    } catch (error) {
      console.error("Error saving expense:", error);
      alert(error.message);
    }
  }

  // Loads an expense into the form for editing.
  function handleEditExpense(expense) {
    setExpenseForm({
      amount: String(expense.amount),
      description: expense.description,
      category: expense.category || "",
      date: expense.date,
      paymentMethod: expense.paymentMethod || expense.payment_method || "",
    });

    setEditingExpenseId(expense.id);
    document.getElementById("expense-description")?.focus();
  }

  // Confirms and deletes an expense from the database and local state.
  async function handleDeleteExpense(expenseId) {
    if (!window.confirm("Delete this expense? This action cannot be undone.")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId)
        .eq("user_id", userId);

      if (error) throw error;

      setExpenses((previousExpenses) =>
        previousExpenses.filter((expense) => expense.id !== expenseId)
      );

      if (editingExpenseId === expenseId) {
        resetForm();
      }
    } catch (error) {
      console.error("Error deleting expense:", error);
      alert(error.message);
    }
  }

  return (
    <section className="dashboard-content expense-content">
      <div className="expense-welcome">
        <div>
          <span className="income-eyebrow">FINANCIAL MANAGEMENT</span>
          <h2>Manage your expenses</h2>
          <p>Record and organize your everyday spending.</p>
        </div>
        <span className="demo-label">EXPENSE TRACKING</span>
      </div>

      <article className="expense-summary-card">
        <div className="expense-summary-icon">
          <Icon type="receipt" />
        </div>
        <div>
          <span>Total Expenses</span>
          <strong>
            {totalExpenses.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </strong>
          <small>{expenses.length} expense records</small>
        </div>
      </article>

      <article className="dashboard-panel expense-form-panel">
        <div className="income-panel-heading">
          <div>
            <h3>{editingExpenseId ? "Edit Expense" : "Add New Expense"}</h3>
            <p>
              {editingExpenseId
                ? "Update the details of this expense."
                : "Enter the details of the expense you made."}
            </p>
          </div>
          <span className="expense-plus">{editingExpenseId ? "✎" : "+"}</span>
        </div>

        <form className="income-form" onSubmit={handleSaveExpense}>
          <div className="income-field">
            <label htmlFor="expense-description">Description</label>
            <input
              id="expense-description"
              type="text"
              placeholder="e.g. Grocery shopping"
              value={expenseForm.description}
              onChange={(event) =>
                setExpenseForm({
                  ...expenseForm,
                  description: event.target.value,
                })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="expense-amount">Amount (R$)</label>
            <input
              id="expense-amount"
              type="number"
              placeholder="0.00"
              min="0.01"
              step="0.01"
              value={expenseForm.amount}
              onChange={(event) =>
                setExpenseForm({ ...expenseForm, amount: event.target.value })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="expense-category">Category</label>
            <select
              id="expense-category"
              value={expenseForm.category}
              onChange={(event) =>
                setExpenseForm({
                  ...expenseForm,
                  category: event.target.value,
                })
              }
              required
            >
              <option value="">Select a category</option>
              <option value="Housing">Housing</option>
              <option value="Food">Food</option>
              <option value="Transportation">Transportation</option>
              <option value="Health">Health</option>
              <option value="Education">Education</option>
              <option value="Entertainment">Entertainment</option>
              <option value="Shopping">Shopping</option>
              <option value="Bills">Bills</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="income-field">
            <label htmlFor="expense-date">Date</label>
            <input
              id="expense-date"
              type="date"
              value={expenseForm.date}
              onChange={(event) =>
                setExpenseForm({ ...expenseForm, date: event.target.value })
              }
              required
            />
          </div>

          <div className="income-field">
            <label htmlFor="expense-payment-method">Payment Method</label>
            <select
              id="expense-payment-method"
              value={expenseForm.paymentMethod}
              onChange={(event) =>
                setExpenseForm({
                  ...expenseForm,
                  paymentMethod: event.target.value,
                })
              }
              required
            >
              <option value="">Select a payment method</option>
              <option value="Credit card">Credit card</option>
              <option value="Debit card">Debit card</option>
              <option value="Cash">Cash</option>
              <option value="Pix">Pix</option>
              <option value="Bank transfer">Bank transfer</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="income-form-actions expense-form-actions">
            {editingExpenseId && (
              <button
                type="button"
                className="cancel-expense-button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
            <button type="submit" className="add-expense-button">
              {editingExpenseId ? "Save Changes" : "+ Add Expense"}
            </button>
          </div>
        </form>
      </article>

      <article className="dashboard-panel expense-records-panel">
        <div className="income-panel-heading">
          <div>
            <h3>Expense Records</h3>
            <p>All your registered expense transactions.</p>
          </div>
          <Icon type="receipt" />
        </div>

        {expenses.length > 0 ? (
          <div className="income-record-list">
            {[...expenses]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((expense) => (
                <div className="expense-record" key={expense.id}>
                  <div className="expense-record-icon">
                    <Icon type="receipt" />
                  </div>
                  <div className="income-record-info">
                    <strong>{expense.description}</strong>
                    <span>
                      {expense.category} · {expense.paymentMethod} ·{" "}
                      {new Date(`${expense.date}T12:00:00`).toLocaleDateString(
                        "pt-BR"
                      )}
                      {expense.paymentNumber && expense.paymentCount
                        ? ` · Payment ${expense.paymentNumber} of ${expense.paymentCount}`
                        : ""}
                    </span>
                  </div>
                  <strong className="expense-record-amount">
                    −{" "}
                    {Number(expense.amount).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </strong>
                  <div className="expense-record-actions">
                    <button
                      type="button"
                      onClick={() => handleEditExpense(expense)}
                      aria-label={`Edit ${expense.description}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(expense.id)}
                      aria-label={`Delete ${expense.description}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="income-empty-state">
            <Icon type="receipt" />
            <h4>No expense records yet</h4>
            <p>Your registered expense transactions will appear here.</p>
          </div>
        )}
      </article>
    </section>
  );
}

// Selects the app page and manages authentication and sign-out state.
function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentPath = window.location.pathname;

  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  // Signs out the current user and exposes any sign-out error.
  async function handleLogout() {
    setLogoutPending(true);
    setLogoutError("");

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error("Logout error:", error);
      setLogoutError(
        error instanceof Error ? error.message : "Unable to log out. Please try again."
      );
      setLogoutPending(false);
    }
  }

  useEffect(() => {
    let mounted = true;

    // Checks the saved session when the app starts.
    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error("Session error:", error);
        setIsAuthenticated(false);
      } else {
        setIsAuthenticated(Boolean(data.session));
      }

      setAuthLoading(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setIsAuthenticated(Boolean(session));
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !isAuthenticated && currentPath === "/dashboard") {
      window.location.replace("/login");
    }
  }, [authLoading, isAuthenticated, currentPath]);

  const features = [
    {
      icon: "wallet",
      title: "Income management",
      description: "Organize salaries and other sources of income.",
    },
    {
      icon: "receipt",
      title: "Expense tracking",
      description: "Record and categorize your everyday spending.",
    },
    {
      icon: "calendar",
      title: "Installment management",
      description:
        "Track purchases split into installments across future months.",
    },
    {
      icon: "chart",
      title: "Budget monitoring",
      description: "Know how much you have spent and how much remains.",
    },
    {
      icon: "dashboard",
      title: "Financial dashboard",
      description: "See your financial situation at a glance.",
    },
    {
      icon: "future",
      title: "Future planning",
      description: "Prepare for upcoming payments and recurring expenses.",
    },
  ];

   if (currentPath === "/dashboard") {
   if (authLoading) {
    return (
      <div className="auth-loading">
        <p>Verifying your session...</p>
      </div>
    );
    }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Dashboard
      onLogout={handleLogout}
      logoutPending={logoutPending}
      logoutError={logoutError}
    />
  );
  }

   if (currentPath === "/signup") {
   return <Signup />;
   }

   if (currentPath === "/login") {
   return <Login />;
   }

  return (
    <>
      {/* HOME PAGE NAVIGATION */}
      <header className={`site-header ${mobileMenuOpen ? "menu-open" : ""}`}>
        <div className="site-header-inner">
          {/* Hamburger: always shows ☰, always opens the drawer */}
          <button
            className="mobile-nav-toggle"
            type="button"
            aria-label="Open navigation"
            aria-expanded={mobileMenuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Icon type="menu" />
          </button>

          <a className="brand" href="#home" aria-label="FinTrack home">
            <span className="brand-mark">
              <Icon type="wallet" />
            </span>
            <span className="brand-word">
              Fin<span>Track</span>
            </span>
          </a>

          <nav
            className={`main-nav ${mobileMenuOpen ? "is-open" : ""}`}
            id="primary-navigation"
            aria-label="Main navigation"
          >
            {/* Close (X) button lives INSIDE the drawer, top-right */}
            <button
              className="mobile-nav-close"
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Icon type="close" />
            </button>

            <a href="#problem" onClick={() => setMobileMenuOpen(false)}>
              Why FinTrack
            </a>
            <a href="#solution" onClick={() => setMobileMenuOpen(false)}>
              Our Solution
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
              How It Works
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>
              Features
            </a>
          </nav>

          <div className="header-actions">
            <a className="login-button" href="/login">
              <span>Sign In</span>
              <span className="nav-cta-arrow" aria-hidden="true">
                →
              </span>
            </a>
          </div>
        </div>

        {/* Backdrop: clicking the body/page closes the drawer */}
        {mobileMenuOpen && (
          <button
            className="mobile-nav-backdrop"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </header>

      <main>
        {/* HERO */}
        <section className="hero gradient-section" id="home">
          <div className="hero-copy">
            <h1>Your money, your control.</h1>
            <p>
              Organize your finances, track your expenses, and plan your
              <br className="desktop-break" />
              future with confidence.
            </p>
          </div>
        </section>

        <section className="app-preview">
          <div className="app-preview-heading">
            <span className="app-preview-eyebrow">A CLOSER LOOK</span>
            <h2>Your finances, all in one place.</h2>
            <p>A preview of the tools that help you stay in control.</p>
          </div>
          <div className="app-preview-window">
            <div className="app-preview-toolbar" aria-hidden="true">
              <div className="app-preview-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="app-preview-address">fintrack.app/dashboard</span>
              <span className="app-preview-toolbar-mark">F</span>
            </div>
            <img
              className="app-preview-image"
              src="/appimage.png"
              alt="Preview of the FinTrack financial dashboard"
            />
          </div>
        </section>

        {/* PROBLEM */}
        <section className="content-section gradient-section" id="problem">
          <div className="section-inner">
            <SectionLabel>Problem</SectionLabel>
            <h2>Managing money shouldn't be complicated.</h2>
            <p className="section-description">
              Keeping track of income, recurring expenses, and credit card
              installments can be challenging. Without a clear overview, it's
              easy to lose control of your monthly budget.
            </p>
          </div>
        </section>

        {/* SOLUTION */}
        <section className="content-section light-section" id="solution">
          <div className="section-inner">
            <SectionLabel>Solution</SectionLabel>
            <h2>A simpler way to manage your finances.</h2>
            <p className="section-description">
              FinTrack brings your financial information together in one place,
              helping you understand your spending, organize payments, and make
              smarter financial decisions.
            </p>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          className="content-section gradient-section how-section"
          id="how-it-works"
        >
          <div className="section-inner">
            <SectionLabel>How it works</SectionLabel>
            <h2>Take control in three simple steps.</h2>

            <div className="steps-grid">
              <article className="step">
                <span className="step-number">01</span>
                <div>
                  <h3>Add your transactions</h3>
                  <p>
                    Record your income and expenses, including recurring
                    payments and installments.
                  </p>
                </div>
              </article>

              <article className="step">
                <span className="step-number">02</span>
                <div>
                  <h3>Set your monthly budget</h3>
                  <p>
                    Define your spending limit and monitor how much of your
                    budget you've used.
                  </p>
                </div>
              </article>

              <article className="step">
                <span className="step-number">03</span>
                <div>
                  <h3>Track your financial future</h3>
                  <p>
                    View scheduled installments and recurring expenses to
                    prepare for the months ahead.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="features-section light-section" id="features">
          <div className="section-inner">
            <SectionLabel>Features</SectionLabel>
            <h2>Everything you need in one place.</h2>

            <div className="features-grid">
              {features.map((feature) => (
                <article className="feature" key={feature.title}>
                  <div className="feature-heading">
                    <Icon type={feature.icon} />
                    <h3>{feature.title}</h3>
                  </div>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>

            {/* CALL TO ACTION */}
            <div className="cta-card" id="login">
              <h2>Start taking control of your finances today.</h2>
              <p>
                Build better financial habits with a clearer view of your money.
              </p>
              <a className="cta-button" href="/signup">
                Create your account
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-block">
            <a className="footer-brand" href="#home" aria-label="FinTrack home">
              Fin<span>Track</span>
            </a>
            <p className="footer-description">
              A clearer view of your money. Organize your finances, build better
              habits, and plan your next move with confidence.
            </p>
          </div>

          <div className="footer-links-group">
            <h3>Explore</h3>
            <a href="#problem">The challenge</a>
            <a href="#solution">Our solution</a>
            <a href="#how-it-works">How it works</a>
            <a href="#features">Features</a>
          </div>

          <div className="footer-links-group">
            <h3>Your finances</h3>
            <a href="/dashboard">Open dashboard</a>
            <a href="/dashboard">Track income</a>
            <a href="/dashboard">Manage expenses</a>
            <a href="/dashboard">Plan a budget</a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} FinTrack. All rights reserved.</p>
          <a href="#home" className="back-to-top">
            Back to top ↑
          </a>
        </div>
      </footer>
    </>
  );
}

export default App;