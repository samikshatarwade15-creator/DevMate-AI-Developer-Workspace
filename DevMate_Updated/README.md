# DevMate – Local AI Developer Workspace

DevMate is a local AI developer workspace with login/registration, a Llama-powered programming assistant through Ollama, project tracking, a searchable code snippet vault, dashboard statistics, chat export, and dark/light themes.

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

## 1. Start Ollama

1. Install Ollama from https://ollama.com/.
2. Download the model if you have not already:

   ```powershell
   ollama pull llama3.2:3b
   ```

3. Keep Ollama running. Its local API normally uses `http://127.0.0.1:11434`.

## 2. Set up the backend

Open a terminal in the `Backend` folder:

```powershell
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

Copy `.env.example` to a file named `.env`. Change `SECRET_KEY` to a long, random private value. Do not share or upload your `.env` file.

Start Flask:

```powershell
python app.py
```

The backend runs at `http://127.0.0.1:5000`. The SQLite account database is created automatically as `Backend/devmate_users.db`.

## 3. Open the frontend

1. In VS Code, open the `Frontend` folder.
2. Right-click `login.html` and choose **Open with Live Server**.
3. Select **Create an account** to register your first account.
4. After registration, DevMate opens. Next time, use the login page.
5. Use **Log out** to end the session.

Keep Flask and Ollama running while using DevMate. Use the same hostname for the frontend and backend: if Live Server opens `http://127.0.0.1:5500`, keep the API on `127.0.0.1`; if it opens `http://localhost:5500`, use `localhost` for the backend API (the frontend scripts choose this automatically).

## Workspace features

- Dashboard statistics for projects, snippets, and user messages.
- Projects can be created, edited, deleted, searched, and assigned Planned, In Progress, or Completed status.
- Code Vault supports language filtering, text search, copy-to-clipboard, and deletion.
- AI Assistant includes example prompts, saved local chat history, clear-chat, and chat export.
- Dark/light theme preference is saved in this browser.
- Layout adapts to smaller screens.

## What is stored right now?

- SQLite stores account email addresses and password hashes. Plain-text passwords are not stored.
- Flask sessions keep track of the currently logged-in account.
- Projects, snippets, and chat history are still stored in the browser's `localStorage`, just as before. They are **not separated by user accounts yet**. This was intentionally left for a later step.
- The AI chat endpoint requires a logged-in session.

## Important limitations

GitHub repository browsing/synchronization and public hosting are not included in this local upgrade. They require separate authorization and deployment configuration. The local AI model also remains available only while Ollama is running on the computer hosting the backend.

This is a local college-project/demo setup, not a production-ready public website. Before launching publicly, use HTTPS, configure secure cookies and a strong secret key, add stronger security protections, and move user projects/snippets/chat into user-specific database records. Do not expose the Flask development server or local Ollama service directly to the internet.
