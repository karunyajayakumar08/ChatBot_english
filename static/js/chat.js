(() => {
  let conversationId = "main";
  let scenarioName = "";
  let busy = false;

  function addText(parent, tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value || "";
    parent.appendChild(element);
    return element;
  }

  function addFeedback(parent, correction, improved, vocabulary) {
    const details = document.createElement("details");
    details.className = "feedback-details";
    addText(details, "summary", "", "A little English feedback");
    const content = document.createElement("div");
    content.className = "feedback-content";
    const original = correction?.original || "";
    const corrected = correction?.corrected || "";
    if (original) addText(content, "div", "", `You wrote: ${original}`);
    if (corrected && corrected !== original) addText(content, "div", "", `A clearer way: ${corrected}`);
    if (correction?.explanation) addText(content, "div", "", `Why: ${correction.explanation}`);
    if (correction?.rule) addText(content, "div", "", `Rule: ${correction.rule}`);
    if (correction?.example) addText(content, "div", "", `Example: ${correction.example}`);
    if (improved && improved !== corrected) addText(content, "div", "", `More natural: ${improved}`);
    if (vocabulary?.word) addText(content, "div", "", `Useful word — ${vocabulary.word}: ${vocabulary.meaning || ""}`);
    if (!content.childElementCount) addText(content, "div", "", "Your sentence is already clear. Keep expressing yourself!");
    details.appendChild(content);
    parent.appendChild(details);
  }

  function appendMessage({ role, content, correction, improved, vocabulary, temporary = false }) {
    const message = document.createElement("div");
    message.className = `message ${role === "user" ? "user" : "assistant"}${temporary ? " temporary-message" : ""}`;
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.innerHTML = role === "user" ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-sparkles"></i>';
    message.appendChild(avatar);
    const body = document.createElement("div");
    body.className = "message-body";
    addText(body, "div", "message-meta", role === "user" ? "You" : "SpeakSmart tutor");
    addText(body, "div", "message-bubble", content);
    if (role !== "user" && !temporary) {
      if (correction || improved || vocabulary) addFeedback(body, correction, improved, vocabulary);
      const tools = document.createElement("div");
      tools.className = "message-tools";
      const speak = document.createElement("button");
      speak.className = "message-tool";
      speak.type = "button";
      speak.dataset.speak = content;
      speak.innerHTML = '<i class="fa-solid fa-volume-high"></i> Listen';
      tools.appendChild(speak);
      body.appendChild(tools);
    }
    message.appendChild(body);
    document.getElementById("chatMessages").appendChild(message);
    return message;
  }

  function renderWelcome() {
    const chat = document.getElementById("chatMessages");
    if (chat.childElementCount) return;
    const text = scenarioName
      ? `You're practising “${scenarioName}.” Say hello or start the conversation in your own words.`
      : "Hi! I'm glad you're here. We can talk about anything you'd like. How has your day been so far?";
    appendMessage({ role: "model", content: text, temporary: true });
  }

  function setBusy(value) {
    busy = value;
    const button = document.getElementById("sendButton");
    button.disabled = value;
    if (value) {
      const item = document.createElement("div");
      item.className = "message assistant typing-message";
      item.innerHTML = '<div class="message-avatar"><i class="fa-solid fa-sparkles"></i></div><div class="message-body"><div class="message-meta">SpeakSmart tutor</div><div class="message-bubble typing-dots" aria-label="Tutor is thinking"><span></span><span></span><span></span></div></div>';
      document.getElementById("chatMessages").appendChild(item);
      item.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else {
      document.querySelector(".typing-message")?.remove();
    }
  }

  async function loadHistory() {
    const chat = document.getElementById("chatMessages");
    chat.replaceChildren();
    document.getElementById("chatContext").textContent = scenarioName || "Free conversation";
    renderWelcome();
    try {
      const result = await window.SpeakSmart.api(`/api/history?conversation_id=${encodeURIComponent(conversationId)}`);
      if (result.messages.length) {
        chat.replaceChildren();
        result.messages.forEach(message => appendMessage({
          role: message.role,
          content: message.content,
          correction: message.correction,
          improved: "",
          vocabulary: null
        }));
      }
    } catch (error) {
      window.SpeakSmart.toast(error.message, true);
    }
  }

  function selectScenario(id, title) {
    conversationId = `scenario-${id}`;
    scenarioName = title;
    document.getElementById("chatContext").textContent = title;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("chatForm");
    const input = document.getElementById("chatInput");
    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 100)}px`;
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const message = input.value.trim();
      if (!message || busy) return;
      renderWelcome();
      const userMessage = appendMessage({ role: "user", content: message, temporary: true });
      input.value = "";
      input.style.height = "auto";
      setBusy(true);
      document.getElementById("chatMessages").lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      try {
        const path = scenarioName ? "/api/conversation" : "/api/chat";
        const payload = scenarioName
          ? { message, scenario: conversationId.replace("scenario-", "") }
          : { message, conversation_id: conversationId };
        const result = await window.SpeakSmart.api(path, { method: "POST", body: JSON.stringify(payload) });
        userMessage.classList.remove("temporary-message");
        appendMessage({
          role: "model",
          content: result.reply,
          correction: result.correction,
          improved: result.improved,
          vocabulary: result.vocabulary
        });
        document.getElementById("chatMessages").lastElementChild.scrollIntoView({ block: "nearest", behavior: "smooth" });
        window.SpeakSmartDashboard?.loadProgress();
        window.SpeakSmartDashboard?.loadChallenges();
      } catch (error) {
        userMessage.remove();
        window.SpeakSmart.toast(error.message, true);
      } finally {
        setBusy(false);
      }
    });
    document.getElementById("clearChat").addEventListener("click", async () => {
      if (!window.confirm("Clear this conversation from your practice history?")) return;
      try {
        await window.SpeakSmart.api("/api/history/clear", {
          method: "POST", body: JSON.stringify({ conversation_id: conversationId })
        });
        document.getElementById("chatMessages").replaceChildren();
        renderWelcome();
        window.SpeakSmart.toast("This conversation has been cleared.");
        window.SpeakSmartDashboard?.loadProgress();
      } catch (error) {
        window.SpeakSmart.toast(error.message, true);
      }
    });
  });

  window.SpeakSmartChat = { loadHistory, selectScenario };
})();
