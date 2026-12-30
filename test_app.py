import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import app as speaksmart


class SpeakSmartApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_config = {
            key: speaksmart.app.config[key]
            for key in ("TESTING", "DATABASE_PATH", "GEMINI_API_KEY", "GEMINI_MODEL")
        }
        speaksmart.app.config.update(
            TESTING=True,
            DATABASE_PATH=Path(self.temp_dir.name) / "test.sqlite3",
            GEMINI_API_KEY="test-key",
        )
        speaksmart.init_db()
        self.client = speaksmart.app.test_client()

    def tearDown(self):
        speaksmart.app.config.update(self.original_config)
        self.temp_dir.cleanup()

    def test_chat_persists_context_and_reports_progress(self):
        expected = {
            "reply": "That sounds lovely!",
            "correction": {
                "original": "I go to park yesterday.",
                "corrected": "I went to the park yesterday.",
                "explanation": "Use the past tense for yesterday.",
                "rule": "Past simple",
                "example": "We visited the park last week.",
            },
            "improved": "I visited the park yesterday.",
            "vocabulary": {"word": "peaceful", "meaning": "calm and quiet"},
            "follow_up": "What did you enjoy most?",
        }
        no_correction = {
            "reply": "That is wonderful!",
            "correction": {
                "original": "I liked the trees.",
                "corrected": "I liked the trees.",
                "explanation": "",
                "rule": "",
                "example": "",
            },
            "improved": "",
            "vocabulary": {},
            "follow_up": "",
        }
        with patch.object(speaksmart, "gemini_json", side_effect=[expected, no_correction]) as generate:
            response = self.client.post("/api/chat", json={
                "message": "I go to park yesterday.", "conversation_id": "main"
            })
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.get_json()["reply"], "That sounds lovely!\n\nWhat did you enjoy most?")
            self.assertEqual(generate.call_args.kwargs["history"], [])

            second = self.client.post("/api/chat", json={
                "message": "I liked the trees.", "conversation_id": "main"
            })
            self.assertEqual(second.status_code, 200)
            history = generate.call_args.kwargs["history"]
            self.assertEqual([entry["role"] for entry in history], ["user", "model"])
            self.assertEqual(history[0]["parts"][0]["text"], "I go to park yesterday.")

        progress = self.client.get("/api/progress").get_json()
        self.assertEqual(progress["total_conversations"], 1)
        self.assertEqual(progress["total_messages"], 2)
        self.assertEqual(progress["grammar_corrections"], 1)

    def test_missing_api_key_returns_clear_error_without_saving_message(self):
        speaksmart.app.config["GEMINI_API_KEY"] = ""
        response = self.client.post("/api/chat", json={
            "message": "Hello there", "conversation_id": "main"
        })
        self.assertEqual(response.status_code, 503)
        self.assertIn("API key", response.get_json()["error"])
        self.assertEqual(self.client.get("/api/history").get_json()["messages"], [])

    def test_grammar_feedback_is_validated_and_counted(self):
        feedback = {
            "original": "She go home.", "corrected": "She goes home.",
            "explanation": "Use goes with she.", "rule": "Third-person singular",
            "example": "He walks to school.",
        }
        with patch.object(speaksmart, "gemini_json", return_value=feedback):
            response = self.client.post("/api/grammar", json={"sentence": "She go home."})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/progress").get_json()["grammar_corrections"], 1)

    def test_input_validation_word_saving_and_daily_challenge(self):
        self.assertEqual(self.client.post("/api/grammar", json={"sentence": "  "}).status_code, 400)
        word = {
            "word": "Curious", "meaning": "Wanting to learn more",
            "example": "She was curious about the new place.",
            "tamil": "", "synonyms": ["inquisitive"], "antonyms": ["indifferent"],
            "difficulty": "Beginner",
        }
        saved = self.client.post("/api/save-word", json=word)
        self.assertEqual(saved.status_code, 201)
        self.assertEqual(self.client.get("/api/saved-words").get_json()["words"][0]["word"], "Curious")
        self.assertEqual(self.client.post("/api/save-word", json=word).status_code, 409)

        completed = self.client.post("/api/challenges/five-sentences/complete", json={})
        self.assertTrue(next(ch for ch in completed.get_json()["challenges"] if ch["id"] == "five-sentences")["completed"])
        self.assertEqual(self.client.post("/api/challenges/not-a-challenge/complete", json={}).status_code, 404)

    def test_settings_validate_and_persist_level(self):
        self.assertEqual(self.client.post("/api/settings", json={"level": "Expert"}).status_code, 400)
        self.assertEqual(self.client.post("/api/settings", json={"level": "Advanced"}).get_json()["level"], "Advanced")
        self.assertEqual(self.client.get("/api/progress").get_json()["level"], "Advanced")

    def test_vocabulary_requires_a_boolean_tamil_option(self):
        response = self.client.post("/api/vocabulary", json={"include_tamil": "yes"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("true or false", response.get_json()["error"])

    def test_sentence_studio_roleplay_and_vocabulary_flows(self):
        improved = {
            "original": "She go to work.",
            "corrected": "She goes to work.",
            "natural": "She heads to work.",
            "professional": "She commutes to work.",
            "explanation": "Use goes with she.",
        }
        roleplay = {
            "reply": "Nice to meet you!",
            "correction": {
                "original": "My name Ravi.",
                "corrected": "My name is Ravi.",
                "explanation": "Use is in this sentence.",
                "rule": "Complete sentence",
                "example": "My name is Maya.",
            },
            "improved": "",
            "vocabulary": {"word": "pleased", "meaning": "happy"},
            "follow_up": "Where are you from?",
        }
        vocabulary = {
            "word": "Curious",
            "meaning": "Wanting to learn more",
            "tamil": "",
            "example": "She was curious about the new place.",
            "synonyms": ["inquisitive"],
            "antonyms": ["indifferent"],
            "difficulty": "Beginner",
        }
        with patch.object(speaksmart, "gemini_json", side_effect=[improved, roleplay, vocabulary]) as generate:
            sentence_response = self.client.post(
                "/api/improve-sentence", json={"sentence": "She go to work."}
            )
            conversation_response = self.client.post(
                "/api/conversation", json={"message": "My name Ravi.", "scenario": "introductions"}
            )
            vocabulary_response = self.client.post("/api/vocabulary", json={"include_tamil": False})

        self.assertEqual(sentence_response.status_code, 200)
        self.assertEqual(sentence_response.get_json()["natural"], "She heads to work.")
        self.assertEqual(conversation_response.status_code, 200)
        self.assertEqual(conversation_response.get_json()["conversation_id"], "scenario-introductions")
        self.assertIn("Where are you from?", conversation_response.get_json()["reply"])
        self.assertEqual(vocabulary_response.status_code, 200)
        self.assertEqual(vocabulary_response.get_json()["word"], "Curious")
        self.assertEqual(generate.call_count, 3)

        saved = self.client.post("/api/save-word", json=vocabulary)
        self.assertEqual(saved.status_code, 201)
        progress = self.client.get("/api/progress").get_json()
        self.assertEqual(progress["total_conversations"], 1)
        self.assertEqual(progress["total_messages"], 1)
        self.assertEqual(progress["grammar_corrections"], 1)
        self.assertEqual(progress["vocabulary_words"], 1)

    def test_history_clear_and_frontend_assets(self):
        reply = {
            "reply": "Nice to meet you!",
            "correction": {},
            "improved": "",
            "vocabulary": {},
            "follow_up": "",
        }
        with patch.object(speaksmart, "gemini_json", return_value=reply):
            self.assertEqual(self.client.post(
                "/api/chat", json={"message": "Hello!", "conversation_id": "main"}
            ).status_code, 200)

        history = self.client.get("/api/history?conversation_id=main").get_json()["messages"]
        self.assertEqual([message["role"] for message in history], ["user", "model"])
        self.assertEqual(
            self.client.post("/api/history/clear", json={"conversation_id": "main"}).status_code, 200
        )
        self.assertEqual(self.client.get("/api/history").get_json()["messages"], [])

        homepage = self.client.get("/")
        self.assertEqual(homepage.status_code, 200)
        for asset in ("/static/css/style.css", "/static/js/main.js", "/static/js/chat.js",
                      "/static/js/dashboard.js", "/static/js/voice.js"):
            response = self.client.get(asset)
            self.assertEqual(response.status_code, 200, asset)
            response.close()
        for page_id in ("page-dashboard", "page-conversation", "page-grammar", "page-vocabulary",
                        "page-improve", "page-scenarios", "page-challenges", "page-progress",
                        "page-settings"):
            self.assertIn(page_id.encode(), homepage.data)

    def test_gemini_tries_supported_fallback_model_after_404(self):
        speaksmart.app.config["GEMINI_MODEL"] = "unavailable-model"
        not_found = Mock(status_code=404)
        success = Mock(status_code=200, ok=True)
        success.json.return_value = {
            "candidates": [{"content": {"parts": [{"text": json.dumps({"reply": "Hello!"})}]}}]
        }
        with patch.object(speaksmart.requests, "post", side_effect=[not_found, success]) as post:
            result = speaksmart.gemini_json("Say hello.")

        self.assertEqual(result, {"reply": "Hello!"})
        self.assertEqual(post.call_count, 2)
        self.assertIn("/unavailable-model:generateContent", post.call_args_list[0].args[0])
        self.assertIn("/gemini-flash-lite-latest:generateContent", post.call_args_list[1].args[0])

    def test_gemini_tries_fallback_model_after_server_error(self):
        speaksmart.app.config["GEMINI_MODEL"] = "unavailable-model"
        unavailable = Mock(status_code=503)
        success = Mock(status_code=200, ok=True)
        success.json.return_value = {
            "candidates": [{"content": {"parts": [{"text": json.dumps({"reply": "Hello!"})}]}}]
        }
        with patch.object(speaksmart.requests, "post", side_effect=[unavailable, success]) as post:
            result = speaksmart.gemini_json("Say hello.")

        self.assertEqual(result, {"reply": "Hello!"})
        self.assertEqual(post.call_count, 2)
        self.assertIn("/unavailable-model:generateContent", post.call_args_list[0].args[0])
        self.assertIn("/gemini-flash-lite-latest:generateContent", post.call_args_list[1].args[0])

    def test_gemini_timeout_returns_actionable_error(self):
        with patch.object(speaksmart.requests, "post", side_effect=speaksmart.requests.Timeout):
            response = self.client.post(
                "/api/chat", json={"message": "Hello!", "conversation_id": "main"}
            )
        self.assertEqual(response.status_code, 503)
        self.assertIn("request timed out", response.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
