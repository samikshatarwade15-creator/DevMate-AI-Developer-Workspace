# DevMate – Developer Workspace

DevMate is a developer workspace with login/registration, a programming assistant using an OpenAI-compatible hosted API, project tracking, a searchable code snippet vault, dashboard statistics, chat export, and dark/light themes.

## Project structure

```text
DevMate_Updated/
├── Frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── style.css
│   ├── auth.css
│   ├── script.js
│   ├── auth.js
│   ├── login.js
│   └── register.js
└── Backend/
    ├── app.py
    ├── requirements.txt
    ├── .env.example
    └── devmate_users.db  (created automatically)
```

## 1. Configure a hosted AI provider

The provider must support the OpenAI-compatible `POST /chat/completions` endpoint. Copy `Backend/.env.example` to `Backend/.env` and set `AI_API_KEY`, `AI_BASE_URL`, and `AI_MODEL` to values from your provider. `AI_BASE_URL` is the API root (for example, `https://api.openai.com/v1`); the backend appends `/chat/completions`. If hosted AI configuration is absent, the assistant displays: “AI Assistant setup is pending. Hosted AI configuration is required.”

Keep `AI_API_KEY` only in the backend environment. Never put it in frontend JavaScript or commit a real key to GitHub.

## 2. Set up the backend

Open a terminal in the `Backend` folder:

```powershell
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

Set a long, random `SECRET_KEY` in `.env`. Keep `.env` private and do not upload it.

Start Flask:

```powershell
python app.py
```

The backend runs at `http://127.0.0.1:5000`. The SQLite account database is created automatically as `Backend/devmate_users.db`.

## 3. Open the frontend

1. In VS Code, open the `Frontend` folder.
2. Open `index.html` with Live Server. The dashboard is available as a public demo.
3. To use AI chat, open `login.html` and create an account or sign in; the chat endpoint still requires a session.
4. Use **Log out** to end a signed-in session. Logging out returns to the public dashboard.

Keep Flask running while using DevMate. Log in before sending AI chat messages; the `/chat` route remains protected by the user session.

## Workspace features

- Dashboard statistics for projects, snippets, and user messages.
- Projects can be created, edited, deleted, searched, and assigned Planned, In Progress, or Completed status.
- Code Vault supports language filtering, text search, copy-to-clipboard, and deletion.
- AI Assistant sends prompts to the configured hosted provider and includes example prompts, saved local chat history, clear-chat, and chat export. Provider availability is checked when a message is sent.
- Dark/light theme preference is saved in this browser.
- Layout adapts to smaller screens.

## What is stored right now?

- SQLite stores account email addresses and password hashes. Plain-text passwords are not stored.
- Flask sessions keep track of the currently logged-in account.
- Projects, snippets, and chat history are still stored in the browser's `localStorage`, just as before. They are **not separated by user accounts yet**. This was intentionally left for a later step.
- The AI chat endpoint requires a logged-in session.

## Important limitations

GitHub repository browsing/synchronization is not included. Hosted AI availability depends on valid provider credentials, model access, network connectivity, and provider limits. The `/health` endpoint reports whether the required AI environment variables are present; it does not test the provider or guarantee chat availability.

This is a college-project/demo setup, not a production-ready public website. Before launching publicly, use HTTPS, configure secure cookies and a strong secret key, add stronger security protections, and move user projects/snippets/chat into user-specific database records. Never expose the AI API key in frontend files or logs.
