(() => {
  async function loadProgress() {
    try {
      const progress = await window.SpeakSmart.api("/api/progress");
      document.getElementById("statConversations").textContent = progress.total_conversations;
      document.getElementById("statMessages").textContent = progress.total_messages;
      document.getElementById("statCorrections").textContent = progress.grammar_corrections;
      document.getElementById("statWords").textContent = progress.vocabulary_words;
      document.getElementById("progressConversations").textContent = progress.total_conversations;
      document.getElementById("progressMessages").textContent = progress.total_messages;
      document.getElementById("progressCorrections").textContent = progress.grammar_corrections;
      document.getElementById("progressWords").textContent = progress.vocabulary_words;
      document.getElementById("sidebarStreak").textContent = progress.streak;
      document.getElementById("progressStreak").textContent = progress.streak;
      document.getElementById("longStreak").textContent = progress.streak;
      document.getElementById("progressLevel").textContent = progress.level;
      document.getElementById("topLevel").textContent = progress.level;
      document.getElementById("sidebarLevel").textContent = `${progress.level} level`;
      document.getElementById("chatLevel").textContent = progress.level;
      window.SPEAKSMART_CONFIG.level = progress.level;
      const radio = document.querySelector(`#settingsForm input[value="${CSS.escape(progress.level)}"]`);
      if (radio) radio.checked = true;
      document.getElementById("progressPercent").textContent = `${progress.challenge_completion}%`;
      document.getElementById("progressRing").style.background =
        `conic-gradient(#7961e7 ${progress.challenge_completion * 3.6}deg, #ece9fa 0deg)`;
      const challengeData = await window.SpeakSmart.api("/api/challenges");
      const previews = challengeData.challenges.slice(0, 4);
      document.getElementById("dashboardChallenges").innerHTML = previews.map(challenge =>
        `<div class="challenge-mini ${challenge.completed ? "done" : ""}"><i class="fa-solid ${challenge.completed ? "fa-circle-check" : "fa-circle"}"></i>${window.SpeakSmart.escapeHtml(challenge.title)}</div>`
      ).join("");
    } catch (error) {
      window.SpeakSmart.toast(error.message, true);
    }
  }

  async function loadChallenges() {
    try {
      const result = await window.SpeakSmart.api("/api/challenges");
      const completeCount = result.challenges.filter(challenge => challenge.completed).length;
      document.getElementById("challengeProgressLabel").textContent = `${completeCount} of ${result.challenges.length} complete`;
      document.getElementById("challengeList").innerHTML = result.challenges.map(challenge =>
        `<div class="challenge-row"><span class="challenge-icon"><i class="fa-solid ${window.SpeakSmart.escapeHtml(challenge.icon)}"></i></span><div class="challenge-row-copy"><strong>${window.SpeakSmart.escapeHtml(challenge.title)}</strong><p>${window.SpeakSmart.escapeHtml(challenge.detail)}</p></div><button class="challenge-check ${challenge.completed ? "completed" : ""}" data-complete="${window.SpeakSmart.escapeHtml(challenge.id)}" ${challenge.completed ? "disabled" : ""}>${challenge.completed ? '<i class="fa-solid fa-check"></i> Done' : "Mark done"}</button></div>`
      ).join("");
      document.querySelectorAll("[data-complete]").forEach(button => {
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await window.SpeakSmart.api(`/api/challenges/${encodeURIComponent(button.dataset.complete)}/complete`, {
              method: "POST", body: JSON.stringify({})
            });
            await loadChallenges();
            await loadProgress();
            window.SpeakSmart.toast("Challenge completed. Nice work!");
          } catch (error) {
            button.disabled = false;
            window.SpeakSmart.toast(error.message, true);
          }
        });
      });
    } catch (error) {
      window.SpeakSmart.toast(error.message, true);
    }
  }

  async function loadSavedWords() {
    try {
      const result = await window.SpeakSmart.api("/api/saved-words");
      document.getElementById("savedWordCount").textContent = result.words.length;
      const container = document.getElementById("savedWords");
      if (!result.words.length) {
        container.innerHTML = '<div class="saved-empty"><i class="fa-regular fa-bookmark"></i><br>Your saved words will live here.<br>Save a word to start your collection.</div>';
        return;
      }
      container.innerHTML = result.words.map(word =>
        `<article class="saved-word-item"><strong>${window.SpeakSmart.escapeHtml(word.word)} <span class="word-date">${window.SpeakSmart.escapeHtml(word.difficulty)}</span></strong><p>${window.SpeakSmart.escapeHtml(word.meaning)}<br><em>${window.SpeakSmart.escapeHtml(word.example)}</em></p></article>`
      ).join("");
    } catch (error) {
      window.SpeakSmart.toast(error.message, true);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadProgress();
    loadChallenges();
    loadSavedWords();
  });

  window.SpeakSmartDashboard = { loadProgress, loadChallenges, loadSavedWords };
})();
