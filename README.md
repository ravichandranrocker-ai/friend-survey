# A Quiet Space — Honest Friendship Questionnaire

A warm, step-by-step web application created for **Ravichandran** to ask 10 honest questions about friendship, trust, and loneliness, and collect responses privately in **Google Sheets**.

## Deploy on GitHub Pages (Upload Files or Git Push)

### Option A: Upload Files Directly on GitHub
1. Create a new repository on https://github.com/new (e.g., `friend-request`).
2. Click **uploading an existing file** and upload `index.html`, `styles.css`, `app.js`, `config.js` (plus any other files you want, **except do NOT upload the `data` folder** so your local responses and passcode stay private).
3. Commit the uploaded files to `main`.
4. Go to **Settings → Pages**:
   - Under **Source**, choose **Deploy from a branch**.
   - Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Wait ~30–60 seconds and refresh **Settings → Pages** to see your live `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/` link!

### Option B: Push via Git
```powershell
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```
Then enable **Settings → Pages** (`Deploy from a branch → main → / (root)` or `GitHub Actions`).

## Running Locally

```bash
npm start
```

- **Questionnaire:** http://localhost:3000
- **Private Creator Inbox:** http://localhost:3000/responses (passcode stored in `data/creator-passcode.txt` or `ADMIN_PASSCODE`).
