(function () {
  "use strict";

  const statsEl = document.getElementById("dashboard-stats-json");
  const stats = statsEl ? JSON.parse(statsEl.textContent) : {};

  /* ---------- Toast Helper ---------- */
  const toastEl = document.getElementById("toast-msg");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2800);
  }

  /* ---------- Sidebar & Tab Navigation ---------- */
  const navButtons = document.querySelectorAll("[data-view-target]");
  const viewSections = document.querySelectorAll(".view-section");
  const sidebarWrapper = document.getElementById("sidebar-wrapper");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");

  function activateView(viewName) {
    viewSections.forEach((sec) => {
      sec.classList.toggle("is-active", sec.dataset.view === viewName);
    });

    navButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.viewTarget === viewName);
    });

    if (sidebarWrapper) {
      sidebarWrapper.classList.remove("is-open");
    }
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.viewTarget;
      activateView(target);
    });
  });

  if (mobileMenuBtn && sidebarWrapper) {
    mobileMenuBtn.addEventListener("click", () => {
      sidebarWrapper.classList.toggle("is-open");
    });

    document.addEventListener("click", (e) => {
      if (
        sidebarWrapper.classList.contains("is-open") &&
        !sidebarWrapper.contains(e.target) &&
        !mobileMenuBtn.contains(e.target)
      ) {
        sidebarWrapper.classList.remove("is-open");
      }
    });
  }

  /* ---------- Performance Bar Chart Filter ---------- */
  const perfFilter = document.getElementById("perf-metric-select");
  const barChartEl = document.getElementById("performance-bar-chart");
  const bestScoreEl = document.getElementById("perf-best-score");
  const bestCaptionEl = document.getElementById("perf-best-caption");

  function renderPerformanceBars(subjectKey) {
    if (!barChartEl || !stats.by_parent_edu || !stats.by_parent_edu.length) return;
    const rows = stats.by_parent_edu;
    const labelsMap = {
      "Master's Degree": ["Master's", "degree"],
      "Bachelor's Degree": ["Bachelor's", "degree"],
      "Associate's Degree": ["Associate's", "degree"],
      "Some College": ["Some", "college"],
      "Some High School": ["Some high", "school"],
      "High School": ["High", "school"],
    };

    let bestVal = 0;
    let bestLabel = "";

    const cols = barChartEl.querySelectorAll(".bar-col");
    rows.forEach((row, idx) => {
      const val = Number(row[subjectKey] || 0);
      if (val > bestVal) {
        bestVal = val;
        bestLabel = row.label;
      }
      const col = cols[idx];
      if (!col) return;
      const scoreEl = col.querySelector(".bar-score");
      const fillEl = col.querySelector(".bar-fill");
      const labelEl = col.querySelector(".bar-label");
      if (scoreEl) scoreEl.textContent = val.toFixed(1);
      if (fillEl) fillEl.style.height = `${Math.max(8, Math.min(100, val))}%`;
      if (labelEl) {
        const lines = labelsMap[row.label] || [row.label];
        labelEl.innerHTML = lines.join("<br>");
      }
      col.title = `${row.label}: ${val.toFixed(1)} avg ${subjectKey} score`;
    });

    if (bestScoreEl && bestVal > 0) {
      bestScoreEl.textContent = bestVal.toFixed(1);
    }
    if (bestCaptionEl && bestLabel) {
      const subjNames = {
        math: "Math score avg",
        reading: "Reading score avg",
        writing: "Writing score avg",
      };
      bestCaptionEl.textContent = `${bestLabel} · ${subjNames[subjectKey] || "Average"}`;
    }
  }

  if (perfFilter) {
    perfFilter.addEventListener("change", (e) => {
      renderPerformanceBars(e.target.value);
    });
  }

  /* ---------- Search Filter on Dashboard ---------- */
  const searchInput = document.getElementById("dashboard-search");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      document.querySelectorAll("[data-searchable]").forEach((el) => {
        const hay = (el.dataset.searchable || el.textContent || "").toLowerCase();
        el.style.display = !q || hay.includes(q) ? "" : "none";
      });
    });
  }

  /* ---------- Sync Range Sliders & Number Inputs ---------- */
  function bindScoreSync(numberId, rangeId, badgeId) {
    const numEl = document.getElementById(numberId);
    const rngEl = document.getElementById(rangeId);
    const bdgEl = document.getElementById(badgeId);
    if (!numEl || !rngEl) return;

    const sync = (val) => {
      const clamped = Math.max(0, Math.min(100, Number(val || 0)));
      numEl.value = clamped;
      rngEl.value = clamped;
      if (bdgEl) bdgEl.textContent = `${clamped} / 100`;
    };

    numEl.addEventListener("input", () => sync(numEl.value));
    rngEl.addEventListener("input", () => sync(rngEl.value));
    sync(numEl.value || rngEl.value);
  }

  bindScoreSync("reading_score", "reading_range", "reading_badge");
  bindScoreSync("writing_score", "writing_range", "writing_badge");

  /* ---------- Prediction Result Renderer ---------- */
  function updatePredictionGauge(score, readingVal, writingVal) {
    const scoreEl = document.getElementById("predicted-score-value");
    const arcEl = document.getElementById("gauge-arc");
    const pillEl = document.getElementById("result-status-pill");
    const cmpMathBar = document.getElementById("cmp-math-fill");
    const cmpMathText = document.getElementById("cmp-math-text");
    const cmpAvgBar = document.getElementById("cmp-avg-fill");
    const cmpAvgText = document.getElementById("cmp-avg-text");

    if (!scoreEl || !arcEl) return;

    const val = Math.max(0, Math.min(100, Number(score)));
    const radius = 74;
    const circumference = 2 * Math.PI * radius;
    arcEl.style.strokeDasharray = `${circumference}`;
    arcEl.style.strokeDashoffset = `${circumference * (1 - val / 100)}`;

    scoreEl.textContent = val.toFixed(1);

    if (pillEl) {
      pillEl.classList.remove("is-high", "is-mid", "is-low");
      if (val >= 80) {
        pillEl.textContent = "Honors Tier (80+)";
        pillEl.classList.add("is-high");
      } else if (val >= 60) {
        pillEl.textContent = "Proficient / Passing";
        pillEl.classList.add("is-mid");
      } else {
        pillEl.textContent = "Needs Math Support";
        pillEl.classList.add("is-low");
      }
    }

    if (cmpMathBar && cmpMathText) {
      cmpMathBar.style.width = `${val}%`;
      cmpMathText.textContent = `${val.toFixed(1)} / 100`;
    }

    const overallAvg = (val + Number(readingVal || 0) + Number(writingVal || 0)) / 3;
    if (cmpAvgBar && cmpAvgText) {
      cmpAvgBar.style.width = `${Math.max(0, Math.min(100, overallAvg))}%`;
      cmpAvgText.textContent = `${overallAvg.toFixed(1)} / 100`;
    }
  }

  /* Initialize gauge if server rendered a result */
  const initialResultEl = document.getElementById("predicted-score-value");
  if (initialResultEl && initialResultEl.dataset.initialScore) {
    const initScore = parseFloat(initialResultEl.dataset.initialScore);
    if (!Number.isNaN(initScore)) {
      const rVal = document.getElementById("reading_score")?.value || 70;
      const wVal = document.getElementById("writing_score")?.value || 70;
      updatePredictionGauge(initScore, rVal, wVal);
    }
  }

  /* ---------- AJAX Prediction Form Handler ---------- */
  const predictorForm = document.getElementById("predictor-form");
  const predictBtn = document.getElementById("predict-submit-btn");

  if (predictorForm) {
    predictorForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!predictorForm.checkValidity()) {
        predictorForm.reportValidity();
        return;
      }

      const formData = new FormData(predictorForm);
      const payload = {
        gender: formData.get("gender"),
        ethnicity: formData.get("ethnicity"),
        parental_level_of_education: formData.get("parental_level_of_education"),
        lunch: formData.get("lunch"),
        test_preparation_course: formData.get("test_preparation_course"),
        reading_score: Number(formData.get("reading_score")),
        writing_score: Number(formData.get("writing_score")),
      };

      const prevText = predictBtn ? predictBtn.textContent : "";
      if (predictBtn) {
        predictBtn.disabled = true;
        predictBtn.textContent = "Predicting...";
      }

      try {
        const res = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || data.status !== "ok") {
          throw new Error(data.message || "Prediction failed");
        }
        updatePredictionGauge(
          data.predicted_math_score,
          payload.reading_score,
          payload.writing_score
        );
        showToast(`Predicted Math Score: ${data.predicted_math_score}`);
      } catch (err) {
        showToast(err.message || "Unable to predict score");
      } finally {
        if (predictBtn) {
          predictBtn.disabled = false;
          predictBtn.textContent = prevText;
        }
      }
    });
  }

  /* ---------- Quick Demo Presets ---------- */
  const presetHighBtn = document.getElementById("preset-high-btn");
  const presetMedianBtn = document.getElementById("preset-median-btn");

  function applyPreset(preset) {
    if (!predictorForm) return;
    Object.entries(preset).forEach(([key, value]) => {
      const el = predictorForm.elements[key];
      if (el) el.value = value;
    });
    const rRange = document.getElementById("reading_range");
    const wRange = document.getElementById("writing_range");
    const rBadge = document.getElementById("reading_badge");
    const wBadge = document.getElementById("writing_badge");
    if (rRange) rRange.value = preset.reading_score;
    if (wRange) wRange.value = preset.writing_score;
    if (rBadge) rBadge.textContent = `${preset.reading_score} / 100`;
    if (wBadge) wBadge.textContent = `${preset.writing_score} / 100`;
    predictorForm.dispatchEvent(new Event("submit", { cancelable: true }));
  }

  if (presetHighBtn) {
    presetHighBtn.addEventListener("click", () => {
      applyPreset({
        gender: "male",
        ethnicity: "group E",
        parental_level_of_education: "master's degree",
        lunch: "standard",
        test_preparation_course: "completed",
        reading_score: 88,
        writing_score: 86,
      });
    });
  }

  if (presetMedianBtn) {
    presetMedianBtn.addEventListener("click", () => {
      applyPreset({
        gender: "female",
        ethnicity: "group C",
        parental_level_of_education: "some college",
        lunch: "standard",
        test_preparation_course: "none",
        reading_score: 70,
        writing_score: 69,
      });
    });
  }

  /* ---------- Interactive UI Action Toasts ---------- */
  document.querySelectorAll("[data-toast]").forEach((el) => {
    el.addEventListener("click", () => {
      showToast(el.dataset.toast);
    });
  });
})();
