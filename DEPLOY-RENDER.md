# Deploying on Render (click by click)

You need: the GitHub repo up to date, and a Render account. Render needs a **paid web service** for a persistent disk. Check the current price on Render's site before you start.

1. Push your latest code to GitHub (VS Code > Source Control > Commit > Sync).
2. Go to render.com > New > **Web Service** > connect the GitHub repo `Kigali-free-hours`.
3. Language: **Docker** (it finds the `Dockerfile` in the repo root). Branch: `main`.
4. Instance type: choose a **paid** type (needed for the disk).
5. Open **Advanced** > **Add Disk**: name `data`, mount path `/data`, size 1 GB is plenty.
6. Environment variables (Advanced > Environment):
   - `ADMIN_PASSWORD` = a long password only you know
   - `DB_FILE` = `/data/kfh.db`
   - `UPLOAD_DIR` = `/data/uploads`
   - `ANTHROPIC_API_KEY` = your key (optional, add later)
   - `VITE_CONTACT_WHATSAPP` = your WhatsApp number as digits with country code (build-time variable, so set it before the first build)
   - Do **not** add `INCLUDE_UNVERIFIED`.
7. Health check path: `/api/health`. Click **Create Web Service**. The first build takes a few minutes.
8. Open the `.onrender.com` address. Go to `/admin`, log in, verify your first places (see `VERIFY-PLACES.md`).
9. Later: Settings > Custom Domains to attach your own domain; Render gives HTTPS automatically.
10. Backups: in `/admin`, use the places export. Also copy `/data` from time to time (Render shell or a scheduled job).

If a build fails, copy the last 20 lines of the log and send them to me.
