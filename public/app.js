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

const form = document.getElementById("meal-form");
const mealTextInput = document.getElementById("meal-text");
const mealTypeSelect = document.getElementById("meal-type");
const analyzeBtn = document.getElementById("analyze-btn");
const statusMsg = document.getElementById("status-msg");
const confirmationCard = document.getElementById("confirmation-card");
const mealTypeBadge = document.getElementById("meal-type-badge");
const mealSummary = document.getElementById("meal-summary");
const clarificationBox = document.getElementById("clarification-box");
const clarificationList = document.getElementById("clarification-list");
const itemsBody = document.getElementById("items-body");
const confirmLogBtn = document.getElementById("confirm-log-btn");
const loggedSection = document.getElementById("logged-section");
const loggedList = document.getElementById("logged-list");

let currentAnalysis = null;

function setStatus(message, isError = false) {
  statusMsg.textContent = message;
  statusMsg.classList.toggle("error", isError);
  statusMsg.hidden = !message;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function renderTotals(items) {
  const totals = items.reduce(
    (acc, item) => {
      acc.grams += item.estimated_grams;
      acc.kcal += item.nutrition.energy_kcal;
      acc.protein += item.nutrition.protein_g;
      acc.carbs += item.nutrition.carbs_g;
      acc.fat += item.nutrition.fat_g;
      acc.fiber += item.nutrition.fiber_g;
      return acc;
    },
    { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  currentAnalysis.totals = {
    energy_kcal: Math.round(totals.kcal),
    protein_g: round1(totals.protein),
    carbs_g: round1(totals.carbs),
    fat_g: round1(totals.fat),
    fiber_g: round1(totals.fiber),
  };

  document.getElementById("total-grams").textContent = `${Math.round(totals.grams)}g`;
  document.getElementById("total-kcal").textContent = String(currentAnalysis.totals.energy_kcal);
  document.getElementById("total-protein").textContent = `${currentAnalysis.totals.protein_g}g`;
  document.getElementById("total-carbs").textContent = `${currentAnalysis.totals.carbs_g}g`;
  document.getElementById("total-fat").textContent = `${currentAnalysis.totals.fat_g}g`;
  document.getElementById("total-fiber").textContent = `${currentAnalysis.totals.fiber_g}g`;
}

function renderConfirmation(analysis) {
  currentAnalysis = structuredClone(analysis);
  // Keep original per-gram baselines so user edits scale macros accurately
  const baselines = currentAnalysis.items.map((item) => {
    const g = item.estimated_grams > 0 ? item.estimated_grams : 1;
    return {
      kcalPerG: item.nutrition.energy_kcal / g,
      proteinPerG: item.nutrition.protein_g / g,
      carbsPerG: item.nutrition.carbs_g / g,
      fatPerG: item.nutrition.fat_g / g,
      fiberPerG: item.nutrition.fiber_g / g,
    };
  });

  mealTypeBadge.textContent = currentAnalysis.meal_type;
  mealSummary.textContent = currentAnalysis.meal_summary;

  if (
    currentAnalysis.needs_clarification &&
    currentAnalysis.clarification_questions?.length > 0
  ) {
    clarificationList.innerHTML = "";
    for (const q of currentAnalysis.clarification_questions) {
      const li = document.createElement("li");
      li.textContent = q;
      clarificationList.appendChild(li);
    }
    clarificationBox.hidden = false;
  } else {
    clarificationBox.hidden = true;
  }

  itemsBody.innerHTML = "";
  currentAnalysis.items.forEach((item, idx) => {
    const tr = document.createElement("tr");
    const sourceLabel = item.matched_food_id ? "KFCT DB" : "Estimated";

    tr.innerHTML = `
      <td>
        <strong>${item.canonical_name}</strong><br />
        <small>${item.quantity_label}</small>
      </td>
      <td>
        <input
          type="number"
          min="0"
          max="5000"
          step="5"
          class="grams-input"
          value="${Math.round(item.estimated_grams)}"
          data-idx="${idx}"
        />
      </td>
      <td data-cell="kcal-${idx}">${Math.round(item.nutrition.energy_kcal)}</td>
      <td data-cell="protein-${idx}">${round1(item.nutrition.protein_g)}g</td>
      <td data-cell="carbs-${idx}">${round1(item.nutrition.carbs_g)}g</td>
      <td data-cell="fat-${idx}">${round1(item.nutrition.fat_g)}g</td>
      <td data-cell="fiber-${idx}">${round1(item.nutrition.fiber_g)}g</td>
      <td>${sourceLabel} (${Math.round(item.confidence * 100)}%)</td>
    `;

    const input = tr.querySelector("input");
    input.addEventListener("input", () => {
      const newGrams = Math.max(0, Number(input.value) || 0);
      const base = baselines[idx];
      item.estimated_grams = newGrams;
      item.nutrition = {
        energy_kcal: Math.round(base.kcalPerG * newGrams),
        protein_g: round1(base.proteinPerG * newGrams),
        carbs_g: round1(base.carbsPerG * newGrams),
        fat_g: round1(base.fatPerG * newGrams),
        fiber_g: round1(base.fiberPerG * newGrams),
      };

      tr.querySelector(`[data-cell="kcal-${idx}"]`).textContent = String(item.nutrition.energy_kcal);
      tr.querySelector(`[data-cell="protein-${idx}"]`).textContent = `${item.nutrition.protein_g}g`;
      tr.querySelector(`[data-cell="carbs-${idx}"]`).textContent = `${item.nutrition.carbs_g}g`;
      tr.querySelector(`[data-cell="fat-${idx}"]`).textContent = `${item.nutrition.fat_g}g`;
      tr.querySelector(`[data-cell="fiber-${idx}"]`).textContent = `${item.nutrition.fiber_g}g`;
      renderTotals(currentAnalysis.items);
    });

    itemsBody.appendChild(tr);
  });

  renderTotals(currentAnalysis.items);
  confirmationCard.hidden = false;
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
  setStatus("Analyzing meal with Gemini & KFCT database...");
  confirmationCard.hidden = true;

  try {
    const result = await analyzeMeal(mealText, mealTypeSelect.value);
    renderConfirmation(result);
    setStatus("");
  } catch (err) {
    setStatus(err.message || "Failed to analyze meal", true);
  } finally {
    analyzeBtn.disabled = false;
  }
});

confirmLogBtn.addEventListener("click", () => {
  if (!currentAnalysis) return;
  const li = document.createElement("li");
  li.textContent = `[${currentAnalysis.meal_type}] ${currentAnalysis.meal_summary} — ${currentAnalysis.totals.energy_kcal} kcal (P: ${currentAnalysis.totals.protein_g}g, C: ${currentAnalysis.totals.carbs_g}g, F: ${currentAnalysis.totals.fat_g}g)`;
  loggedList.prepend(li);
  loggedSection.hidden = false;
  confirmationCard.hidden = true;
  mealTextInput.value = "";
  setStatus("Meal logged!");
});
