# Our Family Hub

A private, warm, real-time shared household dashboard built with **React + Vite + Tailwind CSS + Supabase**.

Both household members sign in with their own Google accounts and share **one household** — every event, reminder, pin, and completion syncs live across both phones and computers.

---

## Features

- **Important Events**: Shared monthly & compact weekly calendar, colour-coded categories (*Family*, *Kids / School*, *Personal*), quick event creation/editing, confirmation before deletion, and live Realtime sync.
- **Key Reminders**: Tactile shared pinboard with quick-add input, optional due dates and categories, pinning to top, smooth completion animations, collapsible Completed list, and live Realtime sync.
- **Warm Light & Dark Themes**: Defaults to warm cream & sage light mode, with a discreet toggle to warm charcoal dark mode remembered locally.
- **True Sync Status**: Displays **"Both synced"** only when Supabase has loaded shared data, subscribed to Realtime updates, and the browser is online.
- **Shared Household Security**: Uses Supabase Row Level Security (`RLS`), database-enforced immutable `household_id` on updates, and zero hardcoded household IDs or service-role keys.

---

## 1. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
3. Go to **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`) — *never use the `service_role` key in frontend code.*

---

## 2. Google OAuth Setup

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - Create an **OAuth 2.0 Client ID** (Web application).
   - Add your Supabase callback URL under **Authorised redirect URIs**:
     ```text
     https://<YOUR-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback
     ```
2. In **Supabase → Authentication → Providers → Google**:
   - Enable Google and paste your Google **Client ID** and **Client Secret**.
3. In **Supabase → Authentication → URL Configuration**:
   - Set **Site URL** to your production Render URL (e.g. `https://your-family-hub.onrender.com`).
   - Add both of these to **Redirect URLs**:
     - `http://localhost:5173`
     - `https://your-family-hub.onrender.com`

---

## 3. Link Both Google Accounts to One Shared Household

1. Open the app and sign in once with **your Google account**.
2. Sign in once with **your wife's Google account** (the app will show a friendly *"Almost home"* screen with each account's User UUID and a Copy button).
3. You can also view both UUIDs under **Supabase → Authentication → Users**.
4. Open [`supabase/bootstrap-household.sql`](./supabase/bootstrap-household.sql), replace the two placeholder UUIDs, and run it in the **Supabase SQL Editor**.
5. Refresh the app — both accounts now open the exact same **"Our Family"** household!

---

## 4. Local Development

Requires **Node.js 18+** (download from [nodejs.org](https://nodejs.org)).

```bash
cp .env.example .env
# Edit .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

npm install
npm run dev
```

Open `http://localhost:5173`.

---

## 5. Deploying with GitHub Actions & GitHub Pages

This repository includes [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) to build and publish automatically on every push to `main`:

1. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
   *(GitHub Pages on a private repository requires GitHub Pro; on GitHub Free the repository must be public.)*
2. Open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Push to `main` (or trigger the workflow in the **Actions** tab). Once complete, open the latest run in **Actions** and click the live GitHub Pages URL under the **deploy** job.
4. Add your live GitHub Pages URL (e.g. `https://primustradermp-cell.github.io/Family-app/`) to **Supabase → Authentication → URL Configuration → Redirect URLs** (and Site URL).

---

## 6. Alternative: Deploying to Render (Static Site)

This repository also includes [`render.yaml`](./render.yaml) if you prefer Render Static Site deployment (free for private repositories):

1. In [Render](https://dashboard.render.com), click **New → Static Site** (or **New → Blueprint**) and connect this private GitHub repository (`family-app`).
2. Confirm settings:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
   - **Rewrite Rule:** `/*` → `/index.html` (handled automatically if using `render.yaml`)
3. Add Environment Variables in Render:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy, then add your live `https://*.onrender.com` URL to **Supabase → Authentication → URL Configuration**.
