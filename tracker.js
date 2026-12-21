// Shared application logic. Login and logout remain in script.js.
// All money is stored as positive amounts; regular transactions are expenses.
let currentUser = null;
let transactions = [];
let selectedPeriod = "";
let monthlyIncome = null;
let busy = false;
let analyticsReady = false;

const $ = id => document.getElementById(id);
const categories = ["Food", "Transport", "Shopping", "Education", "Housing", "Health", "Entertainment", "Other"];
const currency = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 2
});
const money = amount => currency.format(amount);
const cents = amount => Math.round(Number(amount) * 100);
const pad = number => String(number).padStart(2, "0");

function dateString(date) {
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
}

function today() {
    return dateString(new Date());
}

function monthName(period) {
    const [year, month] = period.split("-").map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
        month: "long", year: "numeric"
    });
}

function validPeriod(period) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(period) && Number(period.slice(0, 4)) >= 2000;
}

function lastDay(period) {
    const [year, month] = period.split("-").map(Number);
    return new Date(year, month, 0).getDate();
}

function validAmount(raw) {
    const amount = Number(raw);
    return raw !== "" && Number.isFinite(amount) && amount >= 0.01 &&
        amount <= 9999999999.99 && /^\d+(\.\d{1,2})?$/.test(String(raw));
}

function setStatus(message = "", error = false) {
    const status = $("status");
    if (status) {
        status.textContent = message;
        status.classList.toggle("error", error);
    }
}

function report(error) {
    setStatus(error?.message || String(error), true);
    console.error(error);
}

async function requireUser() {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error || !data?.user) {
        // An authentication failure is not a reason to disable database RLS.
        if (error && ![401, 403].includes(error.status) && error.name !== "AuthSessionMissingError") {
            throw error;
        }
        window.location.replace("index.html");
        return null;
    }
    currentUser = data.user;
    return currentUser;
}

// Database reads are explicitly scoped to the signed-in user.
// RLS independently enforces ownership on the server.
async function getTransactions(period = null) {
    const all = [];
    const pageSize = 500;
    for (let start = 0; ; start += pageSize) {
        let query = supabaseClient.from("transactions")
            .select("id,user_id,description,amount,type,category,transaction_date,created_at")
            .eq("user_id", currentUser.id);
        if (period) {
            query = query.gte("transaction_date", period + "-01")
                .lte("transaction_date", period + "-" + lastDay(period));
        }
        const { data, error } = await query
            .order("transaction_date", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(start, start + pageSize - 1);
        if (error) throw error;
        all.push(...data);
        if (data.length < pageSize) break;
    }
    return all;
}

async function getIncome(period) {
    const [year, month] = period.split("-").map(Number);
    const { data, error } = await supabaseClient.from("monthly_income")
        .select("amount")
        .eq("user_id", currentUser.id)
        .eq("month", month)
        .eq("year", year)
        .maybeSingle();
    if (error) throw error;
    return data ? Number(data.amount) : null;
}

function expensesOnly(records) {
    return records.filter(record => record.type === "expense");
}

function expenseTotal(records) {
    return expensesOnly(records).reduce((sum, record) => sum + cents(record.amount), 0) / 100;
}

// Dashboard
async function loadDashboard() {
    try {
        if (!await requireUser()) return;
        $("username").textContent =
            currentUser.user_metadata?.username || currentUser.email?.split("@")[0] || "there";
        if (!selectedPeriod) {
            selectedPeriod = today().slice(0, 7);
            $("selectedMonth").value = selectedPeriod;
            configureExpenseDate();
        }
        await refreshDashboard();
        setStatus();
    } catch (error) {
        report(error);
    }
}

function configureExpenseDate() {
    const input = $("expenseDate");
    input.min = selectedPeriod + "-01";
    input.max = selectedPeriod + "-" + lastDay(selectedPeriod);
    input.value = today().startsWith(selectedPeriod) ? today() : input.min;
}

async function refreshDashboard() {
    $("selectedMonth").disabled = true;
    $("addButton").disabled = true;
    $("incomeButton").disabled = true;
    try {
        [transactions, monthlyIncome] = await Promise.all([
            getTransactions(selectedPeriod), getIncome(selectedPeriod)
        ]);
        const expenses = expenseTotal(transactions);
        const balance = (cents(monthlyIncome || 0) - cents(expenses)) / 100;
        $("balance").textContent = money(balance);
        $("balance").classList.toggle("negative", balance < 0);
        $("income").textContent = money(monthlyIncome || 0);
        $("incomeNote").textContent = monthlyIncome === null
            ? "Not set — use + Income" : monthName(selectedPeriod);
        $("spendingPeriod").textContent = monthName(selectedPeriod);
        renderTransactions("recentList", expensesOnly(transactions).slice(0, 5));
        const weeks = [];
        for (let first = 1; first <= lastDay(selectedPeriod); first += 7) {
            const last = Math.min(first + 6, lastDay(selectedPeriod));
            const records = transactions.filter(record => {
                const day = Number(record.transaction_date.slice(8));
                return day >= first && day <= last;
            });
            weeks.push({ label: first + "–" + last, value: expenseTotal(records) });
        }
        renderChart("dashboardChart", weeks, true);
        $("incomeButton").disabled = false;
        $("addButton").disabled = false;
    } catch (error) {
        $("balance").textContent = "—";
        $("income").textContent = "—";
        $("recentList").replaceChildren();
        $("dashboardChart").replaceChildren();
        throw error;
    } finally {
        $("selectedMonth").disabled = false;
    }
}

async function changeMonth() {
    const period = $("selectedMonth").value;
    if (!validPeriod(period)) {
        $("selectedMonth").value = selectedPeriod;
        return;
    }
    selectedPeriod = period;
    configureExpenseDate();
    setStatus("Loading selected month…");
    try {
        await refreshDashboard();
        setStatus();
    } catch (error) {
        report(error);
    }
}

// Income is saved only by this function, never by transaction operations.
function openIncome() {
    const [year, month] = selectedPeriod.split("-").map(Number);
    $("incomeMonth").value = String(month);
    $("incomeYear").value = year;
    $("incomeAmount").value = monthlyIncome ?? "";
    $("incomeDialog").showModal();
}

async function saveIncome() {
    if (busy) return;
    const raw = $("incomeAmount").value;
    const month = Number($("incomeMonth").value);
    const year = Number($("incomeYear").value);
    if (!validAmount(raw) || !Number.isInteger(year) || year < 2000 ||
        year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) {
        alert("Enter a valid amount, month and year.");
        return;
    }
    const period = year + "-" + pad(month);
    busy = true;
    $("saveIncomeButton").disabled = true;
    try {
        const existing = await getIncome(period);
        if (existing !== null && existing !== Number(raw) &&
            !confirm("Replace " + monthName(period) + " income of " + money(existing) + "?")) return;
        const { error } = await supabaseClient.from("monthly_income").upsert({
            user_id: currentUser.id, amount: Number(raw), month, year
        }, { onConflict: "user_id,month,year" });
        if (error) throw error;
        $("incomeDialog").close();
        selectedPeriod = period;
        $("selectedMonth").value = period;
        configureExpenseDate();
        setStatus("Monthly income saved.");
        await refreshDashboard();
    } catch (error) {
        report(error);
        if ($("incomeDialog").open) alert(error.message || String(error));
    } finally {
        busy = false;
        $("saveIncomeButton").disabled = false;
    }
}

async function addTransaction() {
    if (busy) return;
    const description = $("text").value.trim();
    const raw = $("amount").value;
    const date = $("expenseDate").value;
    if (!description || !validAmount(raw) || !date.startsWith(selectedPeriod + "-") ||
        !$("expenseDate").checkValidity()) {
        setStatus("Enter a description, positive amount and a date in the selected month.", true);
        return;
    }
    busy = true;
    $("addButton").disabled = true;
    try {
        const { error } = await supabaseClient.from("transactions").insert({
            user_id: currentUser.id, description, amount: Number(raw),
            type: "expense", category: $("category").value, transaction_date: date
        });
        if (error) throw error;
        $("text").value = "";
        $("amount").value = "";
        setStatus("Expense added.");
        await refreshDashboard();
    } catch (error) {
        report(error);
    } finally {
        busy = false;
        if (currentUser) $("addButton").disabled = false;
    }
}

// History and CRUD
async function loadHistory() {
    try {
        if (!await requireUser()) return;
        await refreshHistory();
        setStatus();
    } catch (error) {
        report(error);
    }
}

async function refreshHistory() {
    transactions = await getTransactions();
    const select = $("historyCategory");
    const previous = select.value;
    select.replaceChildren(new Option("All categories", ""));
    [...new Set(transactions.map(record => record.category))].sort().forEach(category => {
        select.add(new Option(category, category));
    });
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
    filterHistory();
}

function filterHistory() {
    const search = $("search").value.trim().toLowerCase();
    const month = $("historyMonth").value;
    const category = $("historyCategory").value;
    const filtered = transactions.filter(record =>
        (!search || ((record.description || "") + " " + record.category).toLowerCase().includes(search)) &&
        (!month || record.transaction_date.startsWith(month + "-")) &&
        (!category || record.category === category));
    $("historyCount").textContent = filtered.length + (filtered.length === 1 ? " record" : " records");
    renderTransactions("historyList", filtered);
}

function clearFilters() {
    $("search").value = "";
    $("historyMonth").value = "";
    $("historyCategory").value = "";
    filterHistory();
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function renderTransactions(listId, records) {
    const list = $(listId);
    list.replaceChildren();
    if (!records.length) {
        list.append(element("p", "empty", "No transactions to display."));
        return;
    }
    for (const record of records) {
        const legacy = record.type !== "expense";
        const row = element("div", "transaction-row");
        const description = element("div", "tx-description");
        const icon = element("span", "tx-icon", (record.category || "?").slice(0, 1).toUpperCase());
        icon.setAttribute("aria-hidden", "true");
        const label = element("div", "tx-text");
        label.append(
            element("strong", "", record.description || record.category),
            element("small", "", record.category + " · " + record.transaction_date +
                (legacy ? " · Legacy income — review" : ""))
        );
        description.append(icon, label);
        const amount = element("div", "tx-amount" + (legacy ? " legacy" : ""), (legacy ? "+" : "−") + money(record.amount));
        const actions = element("div", "tx-actions");
        const edit = element("button", "icon-btn", legacy ? "Fix as expense" : "Edit");
        edit.type = "button";
        edit.onclick = () => editTransaction(record);
        const remove = element("button", "icon-btn danger", "Delete");
        remove.type = "button";
        remove.onclick = () => deleteTransaction(record.id);
        actions.append(edit, remove);
        row.append(description, amount, actions);
        list.append(row);
    }
}

// Use a real edit form rather than prompt-based editing.
function editTransaction(record) {
    if (busy) return;
    const dialog = element("dialog");
    const form = element("form", "stack");
    const heading = element("h2", "", record.type === "expense" ? "Edit expense" : "Convert record to expense");
    form.append(heading);
    if (record.type !== "expense") {
        form.append(element("p", "muted", "Only save if this old record was actually an expense."));
    }
    function field(name, input) {
        const label = element("label", "", name);
        label.append(input);
        form.append(label);
        return input;
    }
    const desc = field("Description", element("input"));
    desc.required = true;
    desc.maxLength = 200;
    desc.value = record.description || record.category;
    const amount = field("Amount (₹)", element("input"));
    amount.type = "number";
    amount.min = "0.01";
    amount.max = "9999999999.99";
    amount.step = "0.01";
    amount.required = true;
    amount.value = record.amount;
    const date = field("Date", element("input"));
    date.type = "date";
    date.min = "2000-01-01";
    date.max = "9999-12-31";
    date.value = record.transaction_date;
    date.required = true;
    const category = field("Category", element("select"));
    [...new Set([...categories, record.category])].forEach(value => category.add(new Option(value, value)));
    category.value = record.category;
    const controls = element("div", "form-row");
    const cancel = element("button", "secondary", "Cancel");
    cancel.type = "button";
    cancel.onclick = () => dialog.close();
    const save = element("button", "primary", "Save expense");
    save.type = "submit";
    controls.append(cancel, save);
    form.append(controls);
    form.onsubmit = async event => {
        event.preventDefault();
        if (busy || !desc.value.trim() || !validAmount(amount.value)) return;
        busy = true;
        save.disabled = true;
        try {
            const { error } = await supabaseClient.from("transactions").update({
                description: desc.value.trim(), amount: Number(amount.value),
                type: "expense", category: category.value, transaction_date: date.value
            }).eq("id", record.id).eq("user_id", currentUser.id).select("id").single();
            if (error) throw error;
            dialog.close();
            setStatus("Expense updated.");
            await refreshPage();
        } catch (error) {
            report(error);
            if (dialog.open) alert(error.message || String(error));
        } finally {
            busy = false;
            save.disabled = false;
        }
    };
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
}

async function deleteTransaction(id) {
    if (busy || !confirm("Delete this transaction permanently?")) return;
    busy = true;
    try {
        const { error } = await supabaseClient.from("transactions").delete()
            .eq("id", id).eq("user_id", currentUser.id).select("id").single();
        if (error) throw error;
        setStatus("Transaction deleted.");
        await refreshPage();
    } catch (error) {
        report(error);
    } finally {
        busy = false;
    }
}

async function refreshPage() {
    if ($("recentList")) await refreshDashboard();
    else if ($("historyList")) await refreshHistory();
}

// Analytics: CSS bars are rendered from cloud data without relying on Chart.js.
async function loadAnalytics() {
    try {
        if (!await requireUser()) return;
        transactions = await getTransactions();
        analyticsReady = true;
        showAnalytics("day");
        setStatus();
    } catch (error) {
        report(error);
    }
}

function showAnalytics(period) {
    if (!analyticsReady) return;
    const now = new Date();
    const year = now.getFullYear();
    const expenses = expensesOnly(transactions);
    let displayed = [];
    const points = [];
    function addPoint(label, predicate) {
        const records = expenses.filter(predicate);
        displayed.push(...records);
        points.push({ label, value: expenseTotal(records) });
    }
    if (period === "day") {
        $("analysisPeriod").textContent = "Last 7 days";
        for (let offset = 6; offset >= 0; offset--) {
            const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
            const key = dateString(day);
            addPoint(day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
                record => record.transaction_date === key);
        }
    } else if (period === "month") {
        $("analysisPeriod").textContent = String(year);
        for (let month = 1; month <= 12; month++) {
            const key = year + "-" + pad(month);
            addPoint(new Date(year, month - 1, 1).toLocaleDateString("en-IN", { month: "short" }),
                record => record.transaction_date.startsWith(key + "-"));
        }
    } else if (period === "year") {
        $("analysisPeriod").textContent = (year - 4) + "–" + year;
        for (let y = year - 4; y <= year; y++) {
            addPoint(String(y), record => record.transaction_date.startsWith(y + "-"));
        }
    } else return;
    for (const [id, key] of [["dailyButton","day"],["monthlyButton","month"],["yearlyButton","year"]]) {
        $(id).classList.toggle("active", key === period);
        $(id).setAttribute("aria-pressed", String(key === period));
    }
    $("analysisTotal").textContent = money(expenseTotal(displayed));
    renderChart("expenseChart", points);
    const totals = new Map();
    for (const record of displayed) {
        totals.set(record.category, (totals.get(record.category) || 0) + cents(record.amount));
    }
    const byCategory = [...totals].map(([label, value]) => ({ label, value: value / 100 }))
        .sort((a, b) => b.value - a.value);
    renderChart("categoryChart", byCategory);
}

function renderChart(id, points, vertical = false) {
    const chart = $(id);
    chart.replaceChildren();
    if (!points.length || points.every(point => point.value === 0)) {
        chart.append(element("p", "empty", "No expenses in this period."));
        return;
    }
    const max = Math.max(1, ...points.map(point => point.value));
    const container = vertical ? element("div", "bar-chart") : chart;
    for (const point of points) {
        const row = element("div", vertical ? "bar-column" : "horizontal-row");
        const track = element("div", vertical ? "bar-track" : "horizontal-track");
        const fill = element("div", vertical ? "bar-fill" : "horizontal-fill");
        fill.style[vertical ? "height" : "width"] = (point.value / max * 100) + "%";
        track.setAttribute("aria-hidden", "true");
        track.append(fill);
        const label = element("span", vertical ? "bar-label" : "", point.label);
        const value = element("span", vertical ? "bar-value" : "", money(point.value));
        row.title = point.label + ": " + money(point.value);
        if (vertical) row.append(value, track, label);
        else row.append(label, track, value);
        container.append(row);
    }
    if (vertical) chart.append(container);
}
