(() => {
  const pageNames = {
    dashboard: "Dashboard", conversation: "AI conversation", grammar: "Grammar coach",
    vocabulary: "Vocabulary builder", improve: "Sentence studio", scenarios: "Practice scenarios",
    challenges: "Daily challenges", progress: "My progress", settings: "Settings"
  };
  const scenarioData = [
    ["introductions", "Introducing yourself", "Meet someone new and share a little about yourself.", "fa-handshake"],
    ["friends", "Talking with friends", "Chat about hobbies, plans, and the little things.", "fa-face-smile"],
    ["interview", "Job interviews", "Practise thoughtful answers to common interview questions.", "fa-briefcase"],
    ["college", "College conversations", "Talk about classes, campus life, and assignments.", "fa-graduation-cap"],
    ["shopping", "Shopping", "Find what you need and ask helpful questions.", "fa-bag-shopping"],
    ["travel", "Travelling", "Practise directions, travel plans, and local tips.", "fa-plane"],
    ["restaurant", "At a restaurant", "Order a meal and have a friendly chat with the server.", "fa-utensils"],
    ["strangers", "Talking with strangers", "Try relaxed small talk in an everyday situation.", "fa-mug-hot"],
    ["workplace", "Workplace communication", "Share ideas and communicate clearly with coworkers.", "fa-laptop"],
    ["discussion", "Group discussions", "Express an opinion and build on someone else's ideas.", "fa-people-group"]
  ];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Something went wrong. Please try again.");
    return body;
  }

  function toast(message, isError = false) {
    const container = document.getElementById("toastContainer");
    const item = document.createElement("div");
    item.className = `toast-message${isError ? " error" : ""}`;
    item.textContent = message;
    container.appendChild(item);
    window.setTimeout(() => item.remove(), 3800);
  }

  function setPage(name) {
    if (!pageNames[name]) return;
    document.querySelectorAll(".page-section").forEach(section => {
      section.classList.toggle("active", section.id === `page-${name}`);
    });
    document.querySelectorAll(".side-nav [data-page], .settings-link").forEach(link => {
      link.classList.toggle("active", link.dataset.page === name);
    });
    document.getElementById("pageTitle").textContent = pageNames[name];
    document.getElementById("sidebar").classList.remove("open");
    if (name === "progress") window.SpeakSmartDashboard?.loadProgress();
    if (name === "challenges") window.SpeakSmartDashboard?.loadChallenges();
    if (name === "vocabulary") window.SpeakSmartDashboard?.loadSavedWords();
    if (name === "conversation") window.SpeakSmartChat?.loadHistory();
  }

  function showResult(container, heading, blocks) {
    container.innerHTML = `<div class="result-content"><h3>${escapeHtml(heading)}</h3>${blocks.map(block =>
      `<div class="result-block ${escapeHtml(block.kind || "")}"><span>${escapeHtml(block.label)}</span><p>${escapeHtml(block.value || "—")}</p>${block.note ? `<small>${escapeHtml(block.note)}</small>` : ""}</div>`
    ).join("")}</div>`;
  }

  function setButtonLoading(button, loading, text) {
    if (loading) {
      button.dataset.originalText = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(text)}`;
    } else {
      button.disabled = false;
      button.innerHTML = button.dataset.originalText || text;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-page]").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        setPage(button.dataset.page);
      });
    });
    document.getElementById("menuToggle").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });
    document.addEventListener("click", event => {
      const sidebar = document.getElementById("sidebar");
      if (sidebar.classList.contains("open") && !sidebar.contains(event.target) &&
          !event.target.closest("#menuToggle")) sidebar.classList.remove("open");
    });
    document.getElementById("todayDate").textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "short", month: "short", day: "numeric"
    }).format(new Date());
    document.getElementById("wordDate").textContent = new Intl.DateTimeFormat(undefined, {
      month: "short", day: "numeric"
    }).format(new Date());
    document.getElementById("scenarioGrid").innerHTML = scenarioData.map(([id, title, detail, icon]) =>
      `<button class="scenario-card" data-scenario="${id}"><span class="scenario-icon"><i class="fa-solid ${icon}"></i></span><strong>${title}</strong><p>${detail}</p><i class="fa-solid fa-arrow-right scenario-arrow"></i></button>`
    ).join("");
    document.querySelectorAll("[data-scenario]").forEach(card => {
      card.addEventListener("click", () => {
        window.SpeakSmartChat?.selectScenario(card.dataset.scenario, card.querySelector("strong").textContent);
        setPage("conversation");
      });
    });

    document.getElementById("grammarForm").addEventListener("submit", async event => {
      event.preventDefault();
      const input = document.getElementById("grammarInput");
      const button = event.currentTarget.querySelector("button[type=submit]");
      if (!input.value.trim()) return toast("Write a sentence first so I can help.", true);
      setButtonLoading(button, true, "Checking your sentence");
      try {
        const result = await api("/api/grammar", {
          method: "POST", body: JSON.stringify({ sentence: input.value.trim() })
        });
        showResult(document.getElementById("grammarResult"), "A little feedback for you", [
          { label: "Your sentence", value: result.original },
          { label: "Corrected sentence", value: result.corrected, kind: "success" },
          { label: "Why this works", value: result.explanation, note: result.rule ? `Rule: ${result.rule}` : "" },
          { label: "Another example", value: result.example, kind: "warm" }
        ]);
      } catch (error) {
        toast(error.message, true);
      } finally {
        setButtonLoading(button, false, "Check my grammar");
      }
    });

    document.getElementById("improveForm").addEventListener("submit", async event => {
      event.preventDefault();
      const input = document.getElementById("improveInput");
      const button = event.currentTarget.querySelector("button[type=submit]");
      if (!input.value.trim()) return toast("Add a sentence you'd like to refine.", true);
      setButtonLoading(button, true, "Finding a few options");
      try {
        const result = await api("/api/improve-sentence", {
          method: "POST", body: JSON.stringify({ sentence: input.value.trim() })
        });
        showResult(document.getElementById("improveResult"), "A few ways to express it", [
          { label: "Original", value: result.original },
          { label: "Grammatically correct", value: result.corrected, kind: "success" },
          { label: "More natural", value: result.natural },
          { label: "Professional", value: result.professional, kind: "warm" },
          { label: "What changed", value: result.explanation }
        ]);
      } catch (error) {
        toast(error.message, true);
      } finally {
        setButtonLoading(button, false, "Show me options");
      }
    });

    document.getElementById("getWord").addEventListener("click", async event => {
      const button = event.currentTarget;
      setButtonLoading(button, true, "Finding your word");
      try {
        const word = await api("/api/vocabulary", {
          method: "POST",
          body: JSON.stringify({ include_tamil: document.getElementById("tamilToggle").checked })
        });
        document.getElementById("wordContent").innerHTML = `
          <div class="word-entry">
            <h2>${escapeHtml(word.word)}</h2>
            <span class="word-difficulty">${escapeHtml(word.difficulty || "Useful word")}</span>
            <div class="word-meaning">${escapeHtml(word.meaning)}</div>
            <div class="word-example">“${escapeHtml(word.example)}”</div>
            <div class="word-meta">${word.tamil ? `Tamil: ${escapeHtml(word.tamil)}<br>` : ""}
              Synonyms: ${escapeHtml((word.synonyms || []).join(", ") || "—")}<br>
              Antonyms: ${escapeHtml((word.antonyms || []).join(", ") || "—")}</div>
            <button class="btn btn-white word-save" id="saveWord"><i class="fa-regular fa-bookmark"></i> Save this word</button>
          </div>`;
        document.getElementById("saveWord").addEventListener("click", async saveButton => {
          const buttonEl = saveButton.currentTarget;
          buttonEl.disabled = true;
          try {
            await api("/api/save-word", { method: "POST", body: JSON.stringify(word) });
            buttonEl.innerHTML = '<i class="fa-solid fa-check"></i> Saved to my words';
            toast(`${word.word} is in your word list.`);
            window.SpeakSmartDashboard?.loadSavedWords();
            window.SpeakSmartDashboard?.loadProgress();
          } catch (error) {
            buttonEl.disabled = false;
            toast(error.message, true);
          }
        });
      } catch (error) {
        toast(error.message, true);
      } finally {
        setButtonLoading(button, false, "Discover today's word");
      }
    });

    document.getElementById("settingsForm").addEventListener("submit", async event => {
      event.preventDefault();
      const level = new FormData(event.currentTarget).get("level");
      if (!level) return toast("Choose a learning level first.", true);
      const button = event.currentTarget.querySelector("button[type=submit]");
      setButtonLoading(button, true, "Saving your level");
      try {
        await api("/api/settings", { method: "POST", body: JSON.stringify({ level }) });
        window.SPEAKSMART_CONFIG.level = level;
        ["topLevel", "sidebarLevel", "chatLevel", "progressLevel"].forEach(id => {
          const element = document.getElementById(id);
          if (element) element.textContent = id === "sidebarLevel" ? `${level} level` : level;
        });
        toast(`Your tutor is ready for ${level.toLowerCase()} practice.`);
      } catch (error) {
        toast(error.message, true);
      } finally {
        setButtonLoading(button, false, "Save my level");
      }
    });

    window.SpeakSmartDashboard?.loadProgress();
    window.SpeakSmartDashboard?.loadChallenges();
    window.SpeakSmartDashboard?.loadSavedWords();
    window.SpeakSmartChat?.loadHistory();
  });

  window.SpeakSmart = { api, toast, escapeHtml, setPage, showResult, scenarioData, setButtonLoading };
})();
