const LOG_STORAGE_KEY = "healthyEat_loggedMeals";
const USER_NAME_KEY = "healthyEat_userName";

export async function analyzeMeal(mealText, mealType) {
  const res = await fetch("/api/meals/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mealText,
      mealType: mealType || undefined,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Unable to analyze meal");
  }

  return res.json();
}

export async function suggestMeals(mealTime, setting, preferences, recentMeals) {
  const res = await fetch("/api/meals/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mealTime,
      setting,
      preferences: preferences || undefined,
      recentMeals: recentMeals?.length ? recentMeals : undefined,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Unable to fetch suggestions");
  }

  return res.json();
}

// --- USER ONBOARDING ---
const onboardingCard = document.getElementById("onboarding-card");
const onboardingForm = document.getElementById("onboarding-form");
const userNameInput = document.getElementById("user-name-input");
const appShell = document.getElementById("app-shell");
const greetingTitle = document.getElementById("greeting-title");
const changeNameBtn = document.getElementById("change-name-btn");

function showAppForUser(name) {
  greetingTitle.textContent = `Karibu ${name}`;
  onboardingCard.hidden = true;
  appShell.hidden = false;
}

function showOnboarding() {
  const existing = localStorage.getItem(USER_NAME_KEY) || "";
  userNameInput.value = existing;
  appShell.hidden = true;
  onboardingCard.hidden = false;
  userNameInput.focus();
}

const savedName = localStorage.getItem(USER_NAME_KEY)?.trim();
if (savedName) {
  showAppForUser(savedName);
} else {
  showOnboarding();
}

onboardingForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = userNameInput.value.trim();
  if (!name) return;
  localStorage.setItem(USER_NAME_KEY, name);
  showAppForUser(name);
});

changeNameBtn.addEventListener("click", () => {
  showOnboarding();
});

// Tab switching
document.querySelectorAll(".tab").forEach((tabBtn) => {
  tabBtn.addEventListener("click", () => {
    const target = tabBtn.dataset.tab;
    document.querySelectorAll(".tab").forEach((b) => {
      const active = b === tabBtn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.getElementById("tab-log").hidden = target !== "log";
    document.getElementById("tab-suggest").hidden = target !== "suggest";
  });
});

// --- TAB 1: LOG A MEAL ---
const form = document.getElementById("meal-form");
const mealTextInput = document.getElementById("meal-text");
const mealTypeSelect = document.getElementById("meal-type");
const analyzeBtn = document.getElementById("analyze-btn");
const statusMsg = document.getElementById("status-msg");
const feedbackCard = document.getElementById("feedback-card");
const mealSummary = document.getElementById("meal-summary");
const heavinessBadge = document.getElementById("heaviness-badge");
const verdictBadge = document.getElementById("verdict-badge");
const mealFeedback = document.getElementById("meal-feedback");
const highlightsRow = document.getElementById("highlights-row");
const suggestionTip = document.getElementById("suggestion-tip");
const confirmLogBtn = document.getElementById("confirm-log-btn");
const loggedSection = document.getElementById("logged-section");
const loggedList = document.getElementById("logged-list");
const clearLogBtn = document.getElementById("clear-log-btn");

let currentAnalysis = null;

function loadLoggedMeals() {
  try {
    return JSON.parse(localStorage.getItem(LOG_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLoggedMeals(meals) {
  localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(meals.slice(0, 15)));
}

function formatVerdict(verdict) {
  const labels = {
    great: "Great meal",
    good: "Good meal",
    okay: "Okay",
    needs_balance: "Needs balance",
  };
  return labels[verdict] || verdict;
}

function renderLoggedMeals() {
  const meals = loadLoggedMeals();
  loggedList.innerHTML = "";
  if (meals.length === 0) {
    loggedSection.hidden = true;
    return;
  }

  for (const m of meals) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>[${m.meal_type}] ${m.meal_summary}</strong> — ${m.heaviness} meal (${formatVerdict(m.verdict)})<br /><small>${m.feedback}</small>`;
    loggedList.appendChild(li);
  }
  loggedSection.hidden = false;
}

function setStatus(el, message, isError = false) {
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.hidden = !message;
}

function renderFeedback(analysis) {
  currentAnalysis = analysis;
  mealSummary.textContent = analysis.meal_summary;
  heavinessBadge.textContent = `${analysis.heaviness} meal`;
  verdictBadge.textContent = formatVerdict(analysis.verdict);
  mealFeedback.textContent = analysis.feedback;
  suggestionTip.textContent = analysis.suggestion_tip;

  highlightsRow.innerHTML = "";
  for (const tag of analysis.highlights || []) {
    const span = document.createElement("span");
    span.className = "highlight-tag";
    span.textContent = tag;
    highlightsRow.appendChild(span);
  }

  feedbackCard.hidden = false;
}

document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    mealTextInput.value = btn.dataset.meal || "";
  });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const mealText = mealTextInput.value.trim();
  if (!mealText) return;

  analyzeBtn.disabled = true;
  setStatus(statusMsg, "Looking it up...");
  feedbackCard.hidden = true;

  try {
    const result = await analyzeMeal(mealText, mealTypeSelect.value);
    renderFeedback(result);
    setStatus(statusMsg, "");
  } catch (err) {
    setStatus(statusMsg, err.message || "Failed to check meal", true);
  } finally {
    analyzeBtn.disabled = false;
  }
});

confirmLogBtn.addEventListener("click", () => {
  if (!currentAnalysis) return;
  const meals = loadLoggedMeals();
  meals.unshift({
    meal_type: currentAnalysis.meal_type,
    meal_summary: currentAnalysis.meal_summary,
    heaviness: currentAnalysis.heaviness,
    verdict: currentAnalysis.verdict,
    feedback: currentAnalysis.feedback,
  });
  saveLoggedMeals(meals);
  renderLoggedMeals();
  feedbackCard.hidden = true;
  mealTextInput.value = "";
  setStatus(statusMsg, "Saved.");
});

clearLogBtn.addEventListener("click", () => {
  localStorage.removeItem(LOG_STORAGE_KEY);
  renderLoggedMeals();
});

renderLoggedMeals();

// --- TAB 2: MEAL SUGGESTIONS ---
const suggestForm = document.getElementById("suggest-form");
const suggestPrefs = document.getElementById("suggest-prefs");
const suggestBtn = document.getElementById("suggest-btn");
const suggestStatus = document.getElementById("suggest-status");
const suggestionsResult = document.getElementById("suggestions-result");
const suggestionsHeading = document.getElementById("suggestions-heading");
const suggestionsIntro = document.getElementById("suggestions-intro");
const suggestionsGrid = document.getElementById("suggestions-grid");
const skipBox = document.getElementById("skip-box");
const skipList = document.getElementById("skip-list");

let selectedMealTime = "breakfast";
let selectedSetting = "any";

document.querySelectorAll("#suggest-time-pills .pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    selectedMealTime = pill.dataset.time;
    document.querySelectorAll("#suggest-time-pills .pill").forEach((p) => {
      p.classList.toggle("active", p === pill);
    });
  });
});

document.querySelectorAll("#suggest-setting-pills .pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    selectedSetting = pill.dataset.setting;
    document.querySelectorAll("#suggest-setting-pills .pill").forEach((p) => {
      p.classList.toggle("active", p === pill);
    });
  });
});

document.querySelectorAll(".pref-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    suggestPrefs.value = btn.dataset.pref || "";
  });
});

function formatSourceType(sourceType) {
  const labels = {
    kibanda_or_shop: "Kibanda / Shop",
    home_cooked: "Home-cooked",
    travel_kit: "Travel kit",
  };
  return labels[sourceType] || sourceType;
}

suggestForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  suggestBtn.disabled = true;
  setStatus(suggestStatus, `Getting ${selectedMealTime} ideas...`);
  suggestionsResult.hidden = true;

  const recentMeals = loadLoggedMeals()
    .slice(0, 4)
    .map((m) => `${m.meal_type}: ${m.meal_summary}`);

  try {
    const data = await suggestMeals(
      selectedMealTime,
      selectedSetting,
      suggestPrefs.value.trim(),
      recentMeals
    );
    suggestionsHeading.textContent = `${data.meal_time.charAt(0).toUpperCase() + data.meal_time.slice(1)} Suggestions`;
    suggestionsIntro.textContent = data.intro;
    suggestionsGrid.innerHTML = "";

    for (const item of data.suggestions) {
      const card = document.createElement("div");
      card.className = "suggestion-item";
      const tagsHtml = (item.tags || [])
        .map((t) => `<span class="highlight-tag">${t}</span>`)
        .join("");
      card.innerHTML = `
        <div class="suggestion-header">
          <h3>${item.title}</h3>
          <span class="badge">${formatSourceType(item.source_type)}</span>
        </div>
        <p>${item.description}</p>
        <p class="suggestion-why">${item.why_it_works}</p>
        <p class="suggestion-howto"><strong>How:</strong> ${item.how_to_prepare_or_order}</p>
        <div class="highlights">${tagsHtml}</div>
      `;
      suggestionsGrid.appendChild(card);
    }

    if (data.what_to_skip?.length) {
      skipList.innerHTML = "";
      for (const s of data.what_to_skip) {
        const li = document.createElement("li");
        li.textContent = s;
        skipList.appendChild(li);
      }
      skipBox.hidden = false;
    } else {
      skipBox.hidden = true;
    }

    suggestionsResult.hidden = false;
    setStatus(suggestStatus, "");
  } catch (err) {
    setStatus(suggestStatus, err.message || "Failed to load suggestions", true);
  } finally {
    suggestBtn.disabled = false;
  }
});
