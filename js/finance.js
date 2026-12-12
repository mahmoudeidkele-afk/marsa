/* ============================================================
   Marsa — student budget panel
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const AI = window.MarsaAI;

  const CATEGORIES = [
    { id: "food", label: "طعام", icon: "coffee" },
    { id: "transport", label: "مواصلات", icon: "compass" },
    { id: "study", label: "دراسة", icon: "book" },
    { id: "care", label: "عناية", icon: "heart" },
    { id: "other", label: "أخرى", icon: "bag" }
  ];

  function category(id) {
    return CATEGORIES.find((item) => item.id === id) || CATEGORIES[CATEGORIES.length - 1];
  }

  function money(value) {
    return `${UI.formatNumber(Math.round(Number(value) || 0))} ج.م`;
  }

  function monthKey(value) {
    return String(value || "").slice(0, 7);
  }

  function currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function monthLabel() {
    return UI.formatDate(new Date(), { month: "long", year: "numeric" });
  }

  function monthExpenses() {
    const key = currentMonth();
    return Store.state.budget.expenses.filter((expense) => monthKey(expense.date) === key);
  }

  function totals() {
    const expenses = monthExpenses();
    const spent = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const limit = Number(Store.state.budget.limit) || 0;
    const remaining = limit - spent;
    const goalsSaved = Store.state.budget.goals.reduce((sum, goal) => sum + Number(goal.saved || 0), 0);
    const goalsTarget = Store.state.budget.goals.reduce((sum, goal) => sum + Number(goal.target || 0), 0);
    return { expenses, spent, limit, remaining, goalsSaved, goalsTarget };
  }

  function expenseCard(expense) {
    const cat = category(expense.category);
    return `
      <article class="expense-row">
        <span class="expense-icon">${UI.icon(cat.icon)}</span>
        <div class="expense-copy">
          <h4>${UI.escapeHTML(expense.title)}</h4>
          <span>${UI.escapeHTML(cat.label)} • ${UI.formatDate(new Date(`${expense.date}T12:00:00`), { day: "numeric", month: "long" })}</span>
        </div>
        <strong class="expense-amount">${money(expense.amount)}</strong>
        <button class="icon-btn icon-btn-sm danger" type="button" data-budget-delete="${UI.escapeAttr(expense.id)}" aria-label="حذف المصروف">${UI.icon("trash")}</button>
      </article>
    `;
  }

  function goalCard(goal) {
    const saved = Number(goal.saved) || 0;
    const target = Number(goal.target) || 1;
    const percent = Math.min(100, Math.round((saved / target) * 100));
    return `
      <article class="goal-card">
        <div class="goal-head">
          <div class="goal-jar" style="--jar:${percent}%">
            <span class="goal-jar-fill"></span>
            <span class="goal-jar-label">${UI.toArabicDigits(percent)}٪</span>
          </div>
          <div>
            <span class="eyebrow eyebrow-warm">حلم صغير</span>
            <h4>${UI.escapeHTML(goal.title)}</h4>
            <p>${money(saved)} من ${money(target)}</p>
          </div>
          <button class="icon-btn icon-btn-sm danger" type="button" data-goal-delete="${UI.escapeAttr(goal.id)}" aria-label="حذف الهدف">${UI.icon("trash")}</button>
        </div>
        <div class="progress-track goal-progress" aria-hidden="true"><span style="width:${percent}%"></span></div>
        <div class="goal-actions">
          <button class="btn btn-soft btn-sm" type="button" data-goal-add="${UI.escapeAttr(goal.id)}">${UI.icon("plus")} أضيفي مبلغًا</button>
          ${saved >= target ? `<span class="goal-complete">${UI.icon("check")} وصلتِ</span>` : `<span class="goal-remaining">باقي ${money(Math.max(0, target - saved))}</span>`}
        </div>
      </article>
    `;
  }

  function render(ctx) {
    const data = totals();
    const percent = data.limit ? Math.min(100, Math.round((data.spent / data.limit) * 100)) : 0;
    const byCategory = CATEGORIES.map((cat) => ({
      ...cat,
      total: data.expenses.filter((expense) => expense.category === cat.id).reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
    })).filter((cat) => cat.total > 0);

    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-warm">ميزانية الطالبة</span>
          <h2>أرقام صغيرة، بلا قلق كبير.</h2>
          <p>سجّلي ما تريدين معرفته فقط. الميزانية خريطة، وليست امتحانًا في الانضباط.</p>
        </div>
        <button class="btn btn-primary" type="button" data-budget-add>${UI.icon("plus")} مصروف جديد</button>
      </div>

      <div class="budget-summary-grid">
        <article class="budget-main-card reveal">
          <div class="budget-main-head">
            <div><span class="eyebrow eyebrow-teal">${monthLabel()}</span><h3>${money(data.spent)} <small>من ${money(data.limit)}</small></h3></div>
            <span class="budget-icon">${UI.icon("wallet")}</span>
          </div>
          <div class="budget-progress">
            <div class="progress-track budget-track" aria-hidden="true"><span style="width:${percent}%" class="${data.remaining < 0 ? "is-over" : ""}"></span></div>
            <div><span>${UI.toArabicDigits(percent)}٪ من الحد</span><span class="${data.remaining < 0 ? "is-over-text" : ""}">${data.remaining >= 0 ? `باقي ${money(data.remaining)}` : `تجاوز ${money(Math.abs(data.remaining))}`}</span></div>
          </div>
          <form class="budget-limit-form" data-budget-limit-form>
            <label class="field"><span>حد الشهر</span><input class="input input-mini" type="number" min="0" step="50" name="limit" value="${UI.escapeAttr(data.limit)}"></label>
            <button class="btn btn-soft btn-sm" type="submit">حدّثي</button>
          </form>
        </article>
        <article class="budget-small-card reveal">
          <span class="budget-small-icon">${UI.icon("jar")}</span>
          <span class="eyebrow eyebrow-warm">وعاء الادخار</span>
          <h3>${money(data.goalsSaved)}</h3>
          <p>محفوظ لأحلامك الصغيرة من أصل ${money(data.goalsTarget)}</p>
        </article>
        <article class="budget-small-card reveal">
          <span class="budget-small-icon">${UI.icon("coffee")}</span>
          <span class="eyebrow eyebrow-rose">مصروفات الشهر</span>
          <h3>${UI.toArabicDigits(data.expenses.length)}</h3>
          <p>عملية مسجّلة. لا تحتاجين أن تسجّلي كل شيء، فقط ما يهمك.</p>
        </article>
      </div>

      ${byCategory.length ? `
        <section class="budget-categories">
          ${byCategory.map((cat) => {
            const width = data.spent ? Math.round((cat.total / data.spent) * 100) : 0;
            return `<article><span>${UI.icon(cat.icon)} ${UI.escapeHTML(cat.label)}</span><strong>${money(cat.total)}</strong><div class="category-bar"><span style="width:${width}%"></span></div></article>`;
          }).join("")}
        </section>
      ` : ""}

      <div class="budget-body-grid">
        <section class="life-section budget-expenses-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-teal">هذا الشهر</span><h3>المصروفات</h3></div>
            <button class="btn btn-ghost btn-sm" type="button" data-budget-add>${UI.icon("plus")} إضافة</button>
          </div>
          ${data.expenses.length ? `<div class="expense-list">${data.expenses.map(expenseCard).join("")}</div>` : UI.emptyState({
            icon: "wallet",
            title: "لا مصروفات مسجّلة",
            text: "أضيفي أول مصروف صغير، حتى لو كان كوب قهوة.",
            action: `<button class="btn btn-primary btn-sm" type="button" data-budget-add>سجّلي مصروفًا</button>`
          })}
        </section>

        <section class="life-section goals-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-warm">ادخار بهدوء</span><h3>أهداف صغيرة</h3></div>
            <button class="btn btn-ghost btn-sm" type="button" data-goal-add-new>${UI.icon("plus")} هدف</button>
          </div>
          ${Store.state.budget.goals.length ? `<div class="goal-list">${Store.state.budget.goals.map(goalCard).join("")}</div>` : UI.emptyState({
            icon: "jar",
            title: "لا أهداف بعد",
            text: "حتى ١٠٠ جنيه في وعاء صغير تصنع فرقًا.",
            action: `<button class="btn btn-primary btn-sm" type="button" data-goal-add-new>أضيفي هدفًا</button>`
          })}
        </section>
      </div>

      <section class="budget-ai-card">
        <div>
          <span class="eyebrow eyebrow-teal">نظرة أهدأ</span>
          <h3>لا تحتاجين حكمًا على مصروفاتك.</h3>
          <p>يمكن لمساعد AI أن ينظر إلى أرقام هذا الشهر ويقترح ثلاث خطوات صغيرة، إذا أردتِ.</p>
        </div>
        <div class="budget-ai-actions">
          <button class="btn btn-primary btn-sm" type="button" data-budget-ai>${UI.icon("sparkles")} اطلبي نظرة</button>
          <button class="btn btn-ghost btn-sm" type="button" data-open-ai-settings>${UI.icon("settings")} إعداد AI</button>
        </div>
      </section>

      <div class="spaces-inline-foot">
        <span>${UI.icon("shield")} المصروفات محفوظة محليًا. لا يتصل أي بنك بهذا التطبيق.</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function openExpense(onSaved) {
    const today = Store.dateKey();
    UI.openModal({
      eyebrow: "خطوة صغيرة",
      title: "مصروف جديد",
      size: "normal",
      body: `
        <form class="life-form" data-expense-form>
          <label class="field"><span>على ماذا؟</span><input class="input" name="title" maxlength="80" placeholder="قهوة، مواصلات، كتاب…" required></label>
          <div class="form-row">
            <label class="field"><span>المبلغ</span><input class="input" name="amount" type="number" min="1" step="0.5" placeholder="0" required></label>
            <label class="field"><span>التصنيف</span><select class="input select" name="category">${CATEGORIES.map((cat) => `<option value="${cat.id}">${cat.label}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span>التاريخ</span><input class="input" type="date" name="date" value="${today}" required></label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">سجّلي المصروف</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-expense-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const created = Store.addExpense({
            title: data.get("title"),
            amount: data.get("amount"),
            category: data.get("category"),
            date: data.get("date")
          });
          if (!created) {
            UI.toast("أضيفي وصفًا ومبلغًا صحيحًا", "warning");
            return;
          }
          UI.closeModal();
          UI.toast("تم تسجيل المصروف", "success");
          if (typeof onSaved === "function") onSaved();
        });
      }
    });
  }

  function openGoal(onSaved) {
    UI.openModal({
      eyebrow: "حلم صغير",
      title: "هدف ادخار",
      size: "normal",
      body: `
        <form class="life-form" data-goal-form>
          <label class="field"><span>ماذا تريدين أن تدّخري له؟</span><input class="input" name="title" maxlength="90" placeholder="رحلة قصيرة، كتاب، كورس…" required></label>
          <label class="field"><span>المبلغ المستهدف</span><input class="input" name="target" type="number" min="1" step="10" placeholder="1000" required></label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("jar")} ابدأي الوعاء</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-goal-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const goal = Store.addGoal({ title: data.get("title"), target: data.get("target") });
          if (!goal) {
            UI.toast("أكملي الاسم والمبلغ", "warning");
            return;
          }
          UI.closeModal();
          UI.toast("بدأ الوعاء الصغير", "success");
          if (typeof onSaved === "function") onSaved();
        });
      }
    });
  }

  function openGoalContribution(goal, onSaved) {
    UI.openModal({
      eyebrow: "خطوة صغيرة",
      title: `إلى ${goal.title}`,
      size: "small",
      body: `
        <form class="life-form" data-contribute-form>
          <label class="field"><span>المبلغ</span><input class="input" name="amount" type="number" min="1" step="1" autofocus placeholder="100" required></label>
          <p class="life-card-note">أي مبلغ صغير يكفي. الادخار ليس مسابقة.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">أضيفي إلى الوعاء</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-contribute-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          Store.contributeGoal(goal.id, data.get("amount"));
          UI.closeModal();
          UI.toast("أصبح الهدف أقرب", "success");
          if (typeof onSaved === "function") onSaved();
        });
      }
    });
  }

  async function openBudgetAdvice() {
    if (!AI.isConfigured()) {
      AI.openSettings();
      return;
    }
    const data = totals();
    const categorySummary = CATEGORIES.map((cat) => {
      const amount = data.expenses.filter((expense) => expense.category === cat.id).reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
      return `${cat.label}: ${amount}`;
    }).filter((line) => !line.endsWith(": 0"));
    UI.openModal({
      eyebrow: "نظرة مالية هادئة",
      title: "ثلاث خطوات صغيرة",
      size: "normal",
      body: `<div class="ai-generator"><div class="ai-generator-output is-pending" data-budget-ai-output>أقرأ الأرقام بهدوء…</div></div>`,
      onMount: async (panel) => {
        const output = panel.querySelector("[data-budget-ai-output]");
        try {
          const answer = await AI.chat(`هذه ميزانية شهرية لطالبة. الحد: ${data.limit} جنيه. المصروف: ${data.spent} جنيه. المتبقي: ${data.remaining}. الفئات: ${categorySummary.join("، ") || "لا مصروفات مسجلة"}. أعطني ثلاث خطوات صغيرة وعملية، دون لوم، وبلغة عربية دافئة.`, {
            system: "أنتِ مساعدة مالية لطالبة. كوني واقعية ولطيفة، ولا تفترضي دخلًا غير مذكور. لا تقدّمي منتجات مالية.",
            maxTokens: 700,
            temperature: 0.6
          });
          output.className = "ai-generator-output";
          output.innerHTML = AI.formatAnswer(answer);
        } catch (error) {
          output.className = "ai-generator-output is-error";
          output.textContent = error.message;
        }
      }
    });
  }

  function bind(panel, ctx) {
    panel.querySelectorAll("[data-budget-add]").forEach((button) => button.addEventListener("click", () => openExpense(ctx.refresh)));
    panel.querySelectorAll("[data-budget-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "حذف المصروف؟", message: "سيُحذف من سجل هذا الجهاز.", confirmLabel: "احذفي" });
        if (ok) {
          Store.deleteExpense(button.dataset.budgetDelete);
          ctx.refresh();
        }
      });
    });
    panel.querySelectorAll("[data-goal-add-new]").forEach((button) => button.addEventListener("click", () => openGoal(ctx.refresh)));
    panel.querySelectorAll("[data-goal-add]").forEach((button) => {
      button.addEventListener("click", () => {
        const goal = Store.state.budget.goals.find((item) => item.id === button.dataset.goalAdd);
        if (goal) openGoalContribution(goal, ctx.refresh);
      });
    });
    panel.querySelectorAll("[data-goal-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "حذف الهدف؟", message: "المبلغ المحفوظ داخل الوعاء سيُحذف من العرض، وليس من حسابك الحقيقي.", confirmLabel: "احذفي الهدف" });
        if (ok) {
          Store.deleteGoal(button.dataset.goalDelete);
          ctx.refresh();
        }
      });
    });
    panel.querySelector("[data-budget-limit-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      Store.setBudgetLimit(data.get("limit"));
      UI.toast("تم تحديث حد الشهر", "success");
      ctx.refresh();
    });
    panel.querySelectorAll("[data-budget-ai]").forEach((button) => button.addEventListener("click", openBudgetAdvice));
    panel.querySelectorAll("[data-open-ai-settings]").forEach((button) => button.addEventListener("click", AI.openSettings));
    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", () => ctx.openAbout()));
  }

  window.MarsaFinance = { render, bind, totals };
})();
