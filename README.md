# MurriPay School CRM

A fully working CRM for managing 9,855 Australian schools — built with React + Supabase.

## Features
- 📋 **9,855 Schools** loaded from all Australian states
- 🏆 **Pipeline tracking** (Lead → Contacted → Proposal → Won/Lost)
- ✅ **Tasks & follow-up reminders** with overdue alerts
- ✉ **Email centre** with templates and bulk logging
- 🎫 **Support tickets** per school
- 📊 **Dashboard** with charts and stats

---

## Step-by-Step Setup Guide (for beginners)

### Step 1 — Install Node.js
1. Go to https://nodejs.org
2. Click the big green "LTS" button to download
3. Open the downloaded file and follow the install wizard
4. When done, open a terminal (Mac: press Cmd+Space → type "terminal" → Enter)
5. Type `node --version` and press Enter — you should see a number like `v20.0.0`

### Step 2 — Create a Supabase account (free database)
1. Go to https://supabase.com and click **Start your project**
2. Sign up with GitHub or email (it's free)
3. Click **New Project**
4. Give it a name like "murripay-crm"
5. Set a database password (write it down!)
6. Choose region: **Southeast Asia (Singapore)** — closest to Australia
7. Click **Create new project** and wait about 1 minute

### Step 3 — Set up the database
1. In Supabase, click **SQL Editor** in the left sidebar
2. Click **New query**
3. Open the file `supabase_schema.sql` from this project folder
4. Copy ALL the text and paste it into the SQL editor
5. Click the green **Run** button
6. You should see "Success" messages

### Step 4 — Get your Supabase keys
1. In Supabase, click **Settings** (gear icon) → **API**
2. Copy the **Project URL** (looks like `https://abcxyz.supabase.co`)
3. Copy the **anon public** key (long string of letters and numbers)

### Step 5 — Set up the project
1. Open your terminal
2. Navigate to this folder:
   ```
   cd path/to/murripay-crm
   ```
   (Tip: on Mac, drag the folder into the terminal window after typing `cd `)
3. Create a `.env` file by copying the example:
   ```
   cp .env.example .env
   ```
4. Open `.env` in a text editor (TextEdit on Mac, Notepad on Windows)
5. Replace the placeholder values:
   ```
   REACT_APP_SUPABASE_URL=https://your-project.supabase.co
   REACT_APP_SUPABASE_ANON_KEY=your-anon-key-here
   ```
6. Save the file

### Step 6 — Install and run
In your terminal, run these two commands (one at a time):
```bash
npm install
npm start
```

The first command downloads the required packages (takes 1-2 minutes).
The second starts the app — it will automatically open in your browser at http://localhost:3000

### Step 7 — Import your schools
1. In the app, click **Import Schools** in the left sidebar
2. Click the big **Import All 9,855 Schools** button
3. Wait 1-2 minutes for the import to complete
4. Click **View Schools** to see all your contacts!

---

## How to use the CRM

### Managing Schools
- Go to **Schools / Contacts** to browse all 9,855 schools
- Use the search bar to find a school by name, suburb, or email
- Filter by state, sector, or pipeline stage
- Click **View** to open a school's full profile
- Click the stage badge (e.g. "Lead") to quickly change their pipeline stage

### School Profile Page
Each school has:
- **Overview** — contact details, notes
- **Tasks** — follow-up reminders
- **Emails** — outreach history
- **Tickets** — support issues
- **Activity** — full history log

### Adding a Task
1. Open a school profile
2. Click **+ Task**
3. Fill in the title, due date, and priority
4. Click **Create Task**

### Logging an Email
1. Open a school profile
2. Click **+ Email**
3. Choose a template or write your own
4. Click **Log Email** to record it in the CRM

### Pipeline
- Click **Pipeline** to see your Kanban board
- Click any deal card to expand it
- Click a stage button to move the deal

### Email Centre
- Go to **Email Centre** → **Compose**
- Choose your audience (by state, sector, stage)
- Pick a template
- Click **Log Emails** to record the campaign

---

## Troubleshooting

**"Something went wrong" or blank screen:**
- Check your `.env` file has the correct Supabase URL and key
- Make sure you ran `supabase_schema.sql` in Supabase

**Import button says "Error":**
- Check your Supabase URL and anon key in `.env`
- Make sure the SQL schema was run first

**App won't start:**
- Make sure Node.js is installed: `node --version`
- Try deleting `node_modules` folder and running `npm install` again

---

## Need help?
Contact your developer or refer to:
- Supabase docs: https://supabase.com/docs
- React docs: https://react.dev
