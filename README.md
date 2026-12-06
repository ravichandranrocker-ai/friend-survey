# A Quiet Space — Honest Friendship Questionnaire

A warm, step-by-step web application created for **Ravichandran** to ask 10 honest questions about friendship, trust, and loneliness, and collect responses privately in a passcode-protected Creator Inbox and automatically in **Google Sheets**.

## Running Locally

```bash
npm start
```

- **Public Questionnaire:** http://localhost:3000
- **Private Creator Inbox:** http://localhost:3000/responses
- **Connected Google Sheet:** Configured in `data/settings.json` (`1fwdr-IMAHod8bWvLoILjMBxUWwyBuU6-Bv6UGlevt_Y`). Every new submission is appended automatically via `gsheets` CLI (when running in Antigravity) or via your Apps Script Web App URL (when deployed externally).

## Deploying Externally (Optional Apps Script Webhook)

If you host this app outside your PC (e.g. Render, Railway, or a VPS):
1. Open your Google Sheet and click **Extensions → Apps Script**.
2. Paste the contents of `google-apps-script/Code.gs` and save.
3. Click **Deploy → New deployment → Web app**, set **Execute as: Me** and **Who has access: Anyone**, then deploy and copy the Web App URL.
4. Paste that URL into `/responses` → **Auto-Send to Google Sheets** (or set `GOOGLE_SHEETS_WEBHOOK_URL`).

## Creator Passcode (Privacy)

The Creator Inbox (`/responses` and `/api/responses`) is always passcode-protected.
- Auto-generated on first run in `data/creator-passcode.txt`.
- Override anytime by editing `data/creator-passcode.txt` or setting `ADMIN_PASSCODE`.
