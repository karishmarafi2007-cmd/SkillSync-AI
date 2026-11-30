# SkillSync AI

SkillSync AI — “Discover Your Skills. Build Your Future.” — is a career-readiness platform for learners and professionals across education backgrounds, career stages, and industries. It supports universal career discovery, categorized skill profiles, tailored assessments, resume analysis, role recommendations, and learning plans.

## Project structure

- `skillsync-ai/` — React 19 + Vite frontend.
- `backend/` — Express API, JWT authentication, Mongoose models, resume parsing, and optional Gemini integration.
- Root `index.html` — launcher that opens the current React app when Vite is running and shows start instructions otherwise.

## Run locally (Windows PowerShell)

Use separate terminals from the project root.

### Backend

```powershell
cd .\backend
npm install
Copy-Item .env.example .env
```

Edit `backend\.env`:

```env
PORT=5000
JWT_SECRET=replace_with_a_long_random_secret
MONGO_URI=mongodb://127.0.0.1:27017/skillsync-ai
GEMINI_API_KEY=
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

For production, set `JWT_SECRET` to a strong private value, configure a reachable `MONGO_URI`, and replace `CORS_ORIGIN` with the exact frontend origin(s). The backend refuses to start in production without MongoDB, rather than silently losing data in memory.

Start the API:

```powershell
npm run dev
```

### Frontend

```powershell
cd .\skillsync-ai
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and profile-image requests to the backend at `http://127.0.0.1:5000`. Set `VITE_API_URL` if the deployed API uses another base URL.

Health check: `http://localhost:5000/api/health`.

## Android app (Capacitor)

The Android project wraps the existing React application; it reuses the same Express API and account data.

1. Install the current Android Studio, Android SDK, and a supported JDK. Configure the backend on a publicly reachable HTTPS host and use MongoDB for persistent production data.
2. Set `VITE_API_URL` in `skillsync-ai\.env` to the backend API base URL, including `/api` (for example, `https://api.your-domain.example/api`). Replace the example host; do not use `localhost` for a device or release build. The value is embedded when the web app is built.
3. Set the backend `CORS_ORIGIN` to the exact production website origin(s) and `https://localhost` for the Android WebView origin. Do not expose credentials or configure the Gemini key in the frontend.
4. From `skillsync-ai\`, run:

   ```powershell
   npm install
   npm run assets:android
   npm run cap:sync
   npm run cap:open
   ```

   The Android package ID is `com.skillsyncai.app`; the app name and launcher/splash assets are SkillSync AI branded. Resume selection uses the existing file-upload flow and does not request unrelated device permissions.
5. In Android Studio, build or sign the APK. For a local debug APK, run `.\gradlew.bat assembleDebug` from `skillsync-ai\android\`; it is written to `android\app\build\outputs\apk\debug\app-debug.apk`.

Native sign-in tokens are stored with Android Keystore-backed secure storage. Browser sessions continue using the existing web storage behavior. The API URL was left as an environment setting because no deployment URL was supplied. CORS, authentication, uploads, AI-provider access, and database persistence must be tested against that deployed HTTPS backend before release.

## Features

- Account registration/login, private profile editing, and profile-image upload.
- Four-step universal career-goal onboarding for education and career stage, 13 expandable career domains, interests, existing and desired skills, custom entries, goals, learning time, and learning preferences; saved preferences can be edited later.
- Categorized skill profiles for technical, creative, communication, professional, leadership, and domain-specific skills, with proficiency editing and user-scoped CRUD.
- PDF and DOCX resume parsing, cross-domain detected skills, role-specific ATS keyword/section estimates, missing skills, and suggestions. Custom roles without a standard skill map do not receive a fabricated ATS percentage.
- Skill assessment centre with aptitude, logical/numerical/verbal ability, general knowledge, subject, professional, technical, and creative-thinking assessments. Quizzes support four-option multiple choice, easy/medium/hard levels (Beginner/Intermediate/Advanced), timed or untimed attempts, navigation, confirmation, server-side scoring, answer explanations, weak-topic resources, retakes, and private history. Profile and prior-result recommendations are based on saved data; performance charts and badges use recorded attempts. AI-generated topic quizzes with validated questions require a backend `GEMINI_API_KEY`. Coding challenges are code-reading questions; submitted code is not executed.
- Skill-, interest-, career-domain-, and goal-based career matches, including qualification and jurisdiction-dependent licensing notes, saved career paths, and job-role recommendations.
- Beginner/intermediate/advanced learning roadmap with domain-aware tasks and saved completion status.
- Profile-based daily study plans with persisted task completion, plus AI-generated flashcards when Gemini is configured.
- Verifiable assessment certificates for scores of 80% or higher. Students can claim certificates, view/print them, and share a public verification page.
- AI mock-interview evaluation, career chatbot, and portfolio-copy generation.
- Portfolio project/achievement management and optional public portfolio URL.
- Responsive dashboard with the signed-in user's profile, Chart.js skill levels, weekly/monthly learning activity, assessment history, achievements, career matches, and recent records. Readiness is an explicitly weighted estimate (skills 40%, latest assessment 30%, latest resume 30%); unavailable signals are excluded, and an overall score is shown as unavailable until there is evidence. Career matches use saved skills and profile signals; education has only a limited contribution and is not the sole determinant.
- Mobile discovery home with profile-based career/assessment recommendations, categories, searchable saved skills and opportunities, personalized learning pathways, study-plan reminders, recent pages, and fixed Home/Categories/Tests/Learning/Profile navigation. Courses are presented as roadmap resources rather than ranked “popular” courses because the existing API has no popularity data.
- Dashboard points are derived from recorded activity (10 per completed roadmap task and 25 per technical assessment); learning streaks use actual completed-task dates.

## Database and AI behavior

- MongoDB persistence is used when `MONGO_URI` points to a reachable MongoDB instance. Mongoose models cover users, skills, assessments, certificates, resumes, recommendations, learning progress, daily study plans, interview sessions, and portfolios.
- When MongoDB is not configured or cannot be reached in development, a fallback keeps data in memory. **Fallback data is lost when the backend stops**; use MongoDB for persistent accounts and progress. `GET /api/health` reports whether the current process is using `mongodb` or `in-memory-fallback`.
- Gemini is optional. Configure `GEMINI_API_KEY` on the backend only. The AI status endpoint is `GET /api/features/ai/status`. Chat, interview scoring, AI flashcards, AI portfolio writing, and AI quiz generation remain unavailable without a key. Career matches, assessment recommendations, roadmap templates, study plans, and the rule-based portion of resume analysis are explicitly data-driven, not AI-generated results. Professional licensing requirements vary by jurisdiction; users should verify them with the relevant regulator.
- Assessment quiz sessions keep correct answers on the backend. Submitted question/answer details and score analysis are stored in the user's assessment history. Session records expire automatically; persistent quiz history requires MongoDB.
- There is no live job-board integration configured. The Jobs page matches skills to curated role profiles and does not present them as current vacancies.
- Resume documents are stored under `backend/uploads/resumes` and are not exposed as static public files. Only profile images are served publicly. Use a private object store and retention policy before production deployment.

## Verification commands

```powershell
cd .\skillsync-ai
npm run lint
npm run build
cd ..\backend
node --check .\server.js
npm test
```
