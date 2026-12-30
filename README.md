# SpeakSmart

SpeakSmart is a responsive English-practice web app built with Flask, SQLite, Bootstrap, and Google's Gemini API. It is designed as a **single learner's local practice space**: it does not include accounts or multi-user authentication.

## What is included

- AI tutor chat with recent conversation context, gentle grammar feedback, vocabulary tips, and saved history.
- Grammar coach and sentence studio powered by Gemini.
- Ten role-play scenarios, with the selected scenario and conversation history saved in SQLite.
- Daily vocabulary with an optional Tamil meaning and a personal saved-word list.
- Daily challenges, English-level settings, practice streak, and progress dashboard.
- Browser speech recognition and speech playback where supported.
- Responsive layout for desktop, tablet, and mobile.

The interface uses one Flask-rendered page with navigable feature views. The backend and UI are separated into `app.py`, `templates/`, and `static/`.

## Requirements

- Python 3.10 or later
- A Google AI Studio Gemini API key
- A modern browser; microphone speech recognition support varies by browser and may require HTTPS or localhost

## Install and run

Open the project folder in VS Code, then run these commands in the integrated terminal:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` and set `GEMINI_API_KEY` to your key. Keep `.env` private; it is excluded by `.gitignore`. You can optionally set `GEMINI_MODEL` and `SECRET_KEY`. The default model is `gemini-2.5-flash`.

Start the app:

```powershell
python app.py
```

Open the local address printed by Flask (normally `http://127.0.0.1:5000`). The SQLite database is created automatically at `database/speaksmart.db`; it is local and excluded from version control.

For production, use a production WSGI server, set a strong random `SECRET_KEY`, serve behind HTTPS, and add authentication and per-user data isolation before exposing the app to multiple learners.

## API

All request bodies are JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/chat` | Tutor chat; accepts `message` and `conversation_id` |
| `POST` | `/api/grammar` | Correct and explain a sentence |
| `POST` | `/api/vocabulary` | Generate a word; accepts optional boolean `include_tamil` |
| `POST` | `/api/improve-sentence` | Return corrected, natural, and professional versions |
| `POST` | `/api/conversation` | Role-play; accepts `message` and a supported `scenario` |
| `GET` | `/api/progress` | Learning statistics and level |
| `GET` | `/api/history?conversation_id=main` | Saved conversation messages |
| `POST` | `/api/history/clear` | Clear one conversation |
| `POST` | `/api/save-word` | Save a vocabulary word |
| `GET` | `/api/saved-words` | List saved words |
| `GET` | `/api/challenges` | Today's challenge list and completion state |
| `POST` | `/api/challenges/<id>/complete` | Mark a daily challenge complete |
| `POST` | `/api/settings` | Save the learner's level |

Supported conversation IDs for role-play are created as `scenario-<scenario>`; scenario names are `introductions`, `friends`, `interview`, `college`, `shopping`, `travel`, `restaurant`, `strangers`, `workplace`, and `discussion`.

## Tests

With the environment activated and dependencies installed:

```powershell
python -m unittest -v
```

Tests use a temporary SQLite database and stub Gemini responses, so they do not need an API key or network access.
