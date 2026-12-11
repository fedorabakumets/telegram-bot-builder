# Installation Guide

[🇷🇺 Русский](INSTALLATION.md) | **🇬🇧 English**

## 📜 Step-by-Step Guide

<details>
<summary><strong>🐳 Quick Start: Docker (recommended)</strong></summary>

**Requirements:** Docker and Docker Compose

```bash
git clone https://github.com/fedorabakumets/telegram-bot-builder.git
cd telegram-bot-builder
docker compose up -d
docker compose logs -f
```

**Useful commands:**

```bash
docker compose down        # Stop
docker compose build --no-cache  # Rebuild
docker compose logs -f     # Logs
```

✅ **Done!** App available at: `http://localhost:5000`

</details>

---

### Manual Installation

### Requirements
- **Node.js** 24 LTS
- **PostgreSQL** ≥ 17
- **Redis** ≥ 7
- **Python** ≥ 3.11 and < 3.15 (3.13 recommended, for generated bots)
- **Git**
<details>
<summary><strong>Step 1: Install Git</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux (Ubuntu/Debian)</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

**Option 1: Via terminal (recommended):**

**Ubuntu/Debian:**
```bash
sudo apt update && sudo apt install -y git
```

**Fedora/CentOS:**
```bash
sudo dnf install -y git
```

**Arch Linux:**
```bash
sudo pacman -S git
```

**Option 2: From website:**
- Go to [git-scm.com/install/linux](https://git-scm.com/install/linux)
- Select your distribution
- Follow the installation instructions

**Verify installation:**
```bash
git --version
```

</td>
<td valign="top">

**Option 1: Via winget (recommended):**
```powershell
winget install --id Git.Git -e --source winget
```

**Option 2: Via installer:**
- Download from [git-scm.com/install/windows](https://git-scm.com/install/windows)
- Run the `.exe` file
- Keep default settings (click "Next")

**Verify installation:**
Open PowerShell as administrator (`Win + X` → "Terminal (Admin)"):
```powershell
git --version
```

> If the version is not displayed, restart PowerShell

</td>
<td valign="top">

**Option 1: Via Homebrew (recommended):**
```bash
# Install Homebrew (if not installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Git
brew install git
```

**Option 2: From website:**
- Go to [git-scm.com/install/mac](https://git-scm.com/install/mac)
- Download the macOS installer (`.dmg`)
- Open the `.dmg` file and drag Git to Applications

**Verify installation:**
```bash
git --version
```

> Homebrew is a package manager for macOS that simplifies software installation

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 2: Install Node.js LTS</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

**Option 1: Via terminal (recommended):**
```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v
```

**Option 2: From website:**
- Go to [nodejs.org](https://nodejs.org/)
- Download the `.deb` or `.rpm` package
- Install: `sudo dpkg -i nodejs_*.deb`

</td>
<td valign="top">

**Option 1: Via winget:**
```powershell
winget install OpenJS.NodeJS.LTS --version 24.22.1
node -v && npm -v
```

**Option 2: From website:**
- Go to [nodejs.org](https://nodejs.org/)
- Download the installer (`.msi`)
- Run and follow the instructions
- Verify installation:
```powershell
node -v
npm -v
```

</td>
<td valign="top">

**Option 1: Via Homebrew:**
```bash
brew install node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
node -v && npm -v
```

**Option 2: From website:**
- Go to [nodejs.org](https://nodejs.org/)
- Download the installer (`.pkg`)
- Run and follow the instructions

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 3: Install PostgreSQL</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

**Option 1: Via terminal:**
```bash
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable postgresql
sudo systemctl start postgresql
```

**Option 2: Official repository:**
- Visit [postgresql.org/download/linux](https://www.postgresql.org/download/linux/)
- Select your distribution
- Follow the instructions

</td>
<td valign="top">

**Option 1: Via winget (recommended):**
```powershell
winget install PostgreSQL.PostgreSQL.17
```

> During installation, remember the password for the `postgres` user (default: `postgres`). Port: `5432`.

**Verify installation:**
```powershell
psql -U postgres -c "SELECT version();"
```

**Option 2: From website:**
- Go to [postgresql.org/download/windows](https://www.postgresql.org/download/windows/)
- Download the installer
- Run and remember the `postgres` password

</td>
<td valign="top">

**Option 1: Via Homebrew:**
```bash
brew install postgresql@15
brew services start postgresql@15
```

**Option 2: From website:**
- Go to [postgresql.org/download/macosx](https://www.postgresql.org/download/macosx/)
- Download the installer
- Run and follow the instructions

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 4: Install Python 3</strong></summary>

> Use Python 3.13; aiogram 3.31.0 does not support Python 3.15. Verify the installed version: Linux distribution packages may differ.


<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

**Option 1: Via terminal:**
```bash
sudo apt install -y python3 python3-venv python3-pip
python3 --version
```

**Option 2: Official website:**
- Visit [python.org/downloads](https://www.python.org/downloads/)
- Select the version for Linux
- Follow the compilation instructions

</td>
<td valign="top">

**Option 1: Via winget:**
```powershell
winget install Python.Python.3.13
```

**Option 2: From website:**
- Go to [python.org/downloads](https://www.python.org/downloads/)
- Download the installer
- During installation, check **"Add Python to PATH"**
- Verify installation:
```powershell
python --version
```

</td>
<td valign="top">

**Option 1: Via Homebrew:**
```bash
brew install python@3.13
python3.13 --version
```

**Option 2: From website:**
- Go to [python.org/downloads](https://www.python.org/downloads/)
- Download the macOS installer (`.pkg`)
- Run and follow the instructions

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 5: Install Redis</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux (Ubuntu/Debian)</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

**Option 1: Via terminal:**
```bash
sudo apt install -y redis-server
sudo systemctl enable redis-server
sudo systemctl start redis-server
```

**Verify installation:**
```bash
redis-cli ping
```
> Should respond with `PONG`

</td>
<td valign="top">

**Option 1: Memurai (recommended for Windows):**

Memurai is a native Windows port, fully compatible with Redis 7.2+. It installs as a Windows service and works without WSL.

```powershell
winget install Memurai.MemuraiDeveloper
```

After installation, the service starts automatically. Management:
```powershell
net start Memurai   # Start
net stop Memurai    # Stop
```

**Option 2: Via WSL2:**

Install Redis inside WSL:
```bash
sudo apt install -y redis-server
sudo service redis-server start
```

**Option 3: Docker:**
```powershell
docker run -d --name redis -p 6379:6379 redis:alpine
```

**Verify installation:**
```powershell
redis-cli ping
```
> Should respond with `PONG`

</td>
<td valign="top">

**Option 1: Via Homebrew:**
```bash
brew install redis
brew services start redis
```

**Verify installation:**
```bash
redis-cli ping
```
> Should respond with `PONG`

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 6: Database Setup</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE telegram_bot_builder;
GRANT ALL PRIVILEGES ON DATABASE telegram_bot_builder TO postgres;
\q
```

> By default, the built-in `postgres` user is used. The password is set during PostgreSQL installation.

</td>
<td valign="top">

```powershell
psql -U postgres
```

```sql
CREATE DATABASE telegram_bot_builder;
GRANT ALL PRIVILEGES ON DATABASE telegram_bot_builder TO postgres;
\q
```

> The `postgres` password is set during installation. If you forgot it, reinstall or change it via `ALTER USER postgres PASSWORD 'new_password';`

</td>
<td valign="top">

```bash
psql postgres
```

```sql
CREATE DATABASE telegram_bot_builder;
GRANT ALL PRIVILEGES ON DATABASE telegram_bot_builder TO postgres;
\q
```

> On macOS, the `postgres` user is usually created without a password when installed via Homebrew.

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 7: Clone the Project</strong></summary>

<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

```bash
cd /opt
sudo git clone https://github.com/fedorabakumets/telegram-bot-builder.git
sudo chown -R "$USER":"$USER" telegram-bot-builder
cd telegram-bot-builder
```

</td>
<td valign="top">

```powershell
mkdir C:\projects
cd C:\projects
git clone https://github.com/fedorabakumets/telegram-bot-builder.git
cd telegram-bot-builder
```

</td>
<td valign="top">

```bash
mkdir -p ~/projects
cd ~/projects
git clone https://github.com/fedorabakumets/telegram-bot-builder.git
cd telegram-bot-builder
```

</td>
</tr>
</table>

</details>

---

<details>
<summary><strong>Step 8: Environment Setup</strong></summary>

**1. Copy the template:**

<table>
<tr>
<th width="33%">🐧 Linux</th>
<th width="33%">🏁 Windows</th>
<th width="33%">🍎 macOS</th>
</tr>
<tr>
<td valign="top">

```bash
cp .env.example .env
nano .env
```

</td>
<td valign="top">

```powershell
copy .env.example .env
notepad .env
```

</td>
<td valign="top">

```bash
cp .env.example .env
nano .env
```

</td>
</tr>
</table>

**2. Minimal variables for local development:**

```env
NODE_ENV=development
PORT=5000

# PostgreSQL
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/telegram_bot_builder

# Redis (Memurai on Windows, redis on Linux/macOS)
REDIS_URL=redis://localhost:6379

# Session signing secret
SESSION_SECRET=any-random-string-for-local

# Admin panel and OpenAPI docs login key
ADMIN_API_KEY=any-random-string-for-local
```

> 🔐 **SESSION_SECRET is mandatory in production.** In `development` you may use any string (or omit it entirely — a dev fallback with a warning is used). But in `NODE_ENV=production` the app **intentionally refuses to start** if `SESSION_SECRET` is missing: without it anyone could forge a session cookie and log in as another user. Generate a strong random value:
>
> ```bash
> # Linux/macOS (or Git Bash on Windows)
> openssl rand -hex 32
> # Any OS with Node.js
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```
>
> Changing `SESSION_SECRET` invalidates all active sessions — users will need to log in again.

> 🔑 **ADMIN_API_KEY is required in production** for the admin panel and protected OpenAPI docs. In `development` you may omit it — the insecure dev fallback `dev-only-insecure-admin-key` is used (with a log warning). In production without `ADMIN_API_KEY`, `/admin` and `/admin/docs` are **not mounted**. Generate a separate value the same way as `SESSION_SECRET`.

> 📖 **API documentation:**
>
> | Mode | URL | Access |
> |------|-----|--------|
> | **Development** | `http://localhost:5000/docs` | Public (for local work) |
> | **Development** | `http://localhost:5000/admin` | Key from `ADMIN_API_KEY` (or dev fallback) |
> | **Production** | `https://your-domain/admin/login` | `ADMIN_API_KEY` only |
> | **Production** | `https://your-domain/admin/docs` | After login: Swagger, Scalar, Redoc, RapiDoc |
>
> OpenAPI spec: `/docs-json` (dev) or `/admin/openapi.json` (prod, after login).

> 💡 Telegram Login is configured via Setup Wizard on first launch — no manual setup needed.

### Studio sessions over HTTP on a VPN

In development, Studio issues session cookies over direct HTTP between private IPv4 addresses. Set `COOKIE_HTTP_ALLOWED_CIDR` to limit issuance to clients in that subnet. Serving HTTP sessions over a network in production requires an explicit subnet.

```env
HOST=192.168.1.116
PORT=5000
COOKIE_HTTP_ALLOWED_CIDR=192.168.1.0/24
```

| Variable | Purpose |
|---|---|
| `HOST` | The server address that Studio listens on. Use a specific private IPv4 address for network HTTP sessions in production. |
| `PORT` | The listening port. Use the same port in the browser URL. |
| `COOKIE_HTTP_ALLOWED_CIDR` | The private IPv4 subnet of clients eligible for a Studio session cookie over direct HTTP. Studio checks the TCP peer address seen by the server. |

The VPN client subnet can differ from the server subnet. If `HOST` and `PORT` are already configured, add only `COOKIE_HTTP_ALLOWED_CIDR`. Use the firewall to restrict access to the port to trusted VPN clients.

After updating the source, run `npm run build:server` and restart the compiled server with `npm start` from the project root. For development, restart `npm run dev`. Open the configured address, such as `http://192.168.1.116:5000`, and sign in again.

For an eligible direct HTTP request, Studio sets an `HttpOnly`, `SameSite=Lax` cookie without `Secure`. HTTPS connections, proxy headers, `COOKIE_SECURE=true`, and an HTTPS `API_BASE_URL` (or `WEBHOOK_BASE_URL` when `API_BASE_URL` is unset) retain `Secure`. Use HTTPS for public deployments.

</details>

---

<details>
<summary><strong>Step 9: Install Dependencies and Run</strong></summary>

**1. Install Node.js dependencies:**
```bash
npm ci
```

**2. Install Python dependencies (for running bots):**
Windows (PowerShell):

```powershell
py -3.13 -m venv .venv-botcraft
.\.venv-botcraft\Scripts\python.exe -m pip install -r requirements.txt
.\.venv-botcraft\Scripts\python.exe -m pip check
```

Linux/macOS:

```sh
python3.13 -m venv .venv-botcraft
.venv-botcraft/bin/python -m pip install -r requirements.txt
.venv-botcraft/bin/python -m pip check
```

Set `PYTHON_PATH` in `.env` to the absolute path of the Python executable inside this environment. On Windows it ends with `/.venv-botcraft/Scripts/python.exe`; on Linux/macOS, `/.venv-botcraft/bin/python`. Do not copy this local path into Docker or Railway.

**3. Run the application:**

| Mode | Command | Description |
|------|---------|-------------|
| **🧪 Development** | `npm run dev` | Run with auto-reload on changes |
| **🚀 Production** | `npm run build` → `npm run start` | Build and run the production version |

✅ **Done!** App available at: `http://localhost:5000`

After startup you also have:
- **Editor:** `http://localhost:5000`
- **OpenAPI (dev):** `http://localhost:5000/docs` — UI hub
- **Admin:** `http://localhost:5000/admin/login` — key from `ADMIN_API_KEY` (or `dev-only-insecure-admin-key` if unset)

</details>

---

<details>
<summary><strong>Step 10: Telegram Login Setup (Setup Wizard)</strong></summary>

> ⚠️ **For local development (`NODE_ENV=development`) this step is optional** — the app works without authentication. Setup Wizard is only needed for production deployment.

On first launch in production, the Setup Wizard will appear — it will ask you to enter credentials for Telegram authentication.

**How to get credentials from BotFather:**

**1.** Open [@BotFather](https://t.me/BotFather) → select your bot → **Bot Settings** → **Login Widget**

![Login Widget](../../assets/images/botfather-login-widget.png)

**2.** Switch to OIDC:

![Switch to OIDC](../../assets/images/botfather-switch-to-oidc.png)

**3.** Confirm the switch:

![Confirm OIDC](../../assets/images/botfather-confirm-oidc.png)

**4.** Copy the **Client ID** and **Client Secret**:

![Client ID and Secret](../../assets/images/botfather-client-id-secret.png)

**5.** Set the Redirect URIs (your application address):

![Redirect URIs](../../assets/images/botfather-redirect-uris.png)

> For local development: `http://localhost:5000`

**6.** Enter the obtained credentials in the Setup Wizard:
- **Client ID** — numeric ID
- **Client Secret** — secret key
- **Bot Username** — bot name without @

✅ After saving, the application is ready to use!

</details>

---

<details>
<summary><strong>Step 11: Connect an AI agent via MCP (optional)</strong></summary>

> 💡 You only need this step if you want to connect an AI agent (Kiro / Cursor / Claude Desktop) to edit bots on the canvas in real time. It is not required for normal use.

The MCP agent is identified by a personal access token (PAT) — like a GitHub/n8n API key. The token is tied to your account and grants access only to your own projects.

**1.** Open a project → **"Agent"** tab → **"Create token"** button.

**2.** Set a name (e.g. "Kiro on laptop") → **"Create"**.

**3.** The full `mcp_…` token is shown **exactly once** — copy it immediately. Only an sha-256 hash is stored in the database; the secret is never shown again.

**4.** Copy the ready-made snippet — default is **Remote URL** (no repo clone). Paste into your MCP client config:

```json
{
  "mcpServers": {
    "botcraft-builder": {
      "url": "https://<your-domain>/mcp",
      "headers": {
        "Authorization": "Bearer mcp_..."
      }
    }
  }
}
```

For local development (repo clone required), the Agent tab also has a **Stdio** snippet:

```json
{
  "mcpServers": {
    "botcraft-builder": {
      "command": "npm",
      "args": ["run", "mcp:bot-builder"],
      "cwd": "<path to project directory>",
      "env": {
        "API_BASE_URL": "http://localhost:5000",
        "MCP_AGENT_TOKEN": "mcp_..."
      }
    }
  }
}
```

> - Remote details: [docs/mcp/remote-http.md](../mcp/remote-http.md).
> - Treat the Bearer / `MCP_AGENT_TOKEN` like a password; never commit it.
> - You can **revoke the token instantly** on the Agent tab.
> - Server flag: `MCP_HTTP_ENABLED` (enabled by default).

</details>

> 💡 **Need to update the project?** See [🔄 How to Update from GitHub](HOW_TO_UPDATE.md)

---
