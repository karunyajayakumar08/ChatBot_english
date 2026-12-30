(() => {
  let recognition = null;
  let synth = null;

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function speak(text) {
    if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
      window.SpeakSmart?.toast("Text-to-speech is not available in this browser.", true);
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.94;
    window.speechSynthesis.speak(utterance);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const micButton = document.getElementById("micButton");
    const input = document.getElementById("chatInput");
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (Recognition) {
      recognition = new Recognition();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => {
        micButton.classList.add("recording");
        micButton.setAttribute("aria-label", "Stop speech recognition");
      };
      recognition.onresult = event => {
        let transcript = "";
        for (let index = 0; index < event.results.length; index += 1) {
          transcript += event.results[index][0].transcript;
        }
        input.value = transcript;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      recognition.onerror = event => {
        if (event.error !== "no-speech" && event.error !== "aborted") {
          window.SpeakSmart?.toast("I couldn't recognise that speech. Please try again or type your message.", true);
        }
      };
      recognition.onend = () => {
        micButton.classList.remove("recording");
        micButton.setAttribute("aria-label", "Speak your message");
      };
    }
    micButton.addEventListener("click", () => {
      if (!recognition) {
        window.SpeakSmart?.toast("Speech recognition is not available in this browser. You can still type your message.", true);
        return;
      }
      if (micButton.classList.contains("recording")) recognition.stop();
      else {
        try {
          recognition.start();
        } catch (_error) {
          window.SpeakSmart?.toast("Microphone is busy. Please try again in a moment.", true);
        }
      }
    });
    document.getElementById("speakLast").addEventListener("click", () => {
      const replies = document.querySelectorAll("#chatMessages .message.assistant .message-bubble");
      const lastReply = replies[replies.length - 1];
      if (!lastReply) return window.SpeakSmart?.toast("There isn't a tutor reply to read aloud yet.");
      speak(lastReply.textContent);
    });
    document.getElementById("stopAudio").addEventListener("click", stopSpeaking);
    document.getElementById("chatMessages").addEventListener("click", event => {
      const button = event.target.closest("[data-speak]");
      if (button) speak(button.dataset.speak);
    });
    synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  });

  window.SpeakSmartVoice = { speak, stopSpeaking, get available() { return Boolean(synth); } };
})();
