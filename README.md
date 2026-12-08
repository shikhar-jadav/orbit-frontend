# Orbit frontend

React 19 + TypeScript + Vite frontend for Orbit. The application includes Orbit chat, named Bot DMs, multi-Bot group conversations, thread history, the skills/connectors Marketplace, routines, settings, workspace artifacts, and streamed tool activity.

## Requirements

- Node.js 22
- npm

## Local development

1. Start the backend separately by following the setup instructions in [orbit-backend](https://github.com/shikhar-jadav/orbit-backend).
2. Install dependencies and start Vite:

   ```bash
   npm ci
   npm run dev
   ```

3. Open the URL printed by Vite (normally `http://localhost:5173`). The Vite development server proxies API paths to `http://127.0.0.1:8000`.

## Quality checks

```bash
npm run build
npm run lint
npm test
```

GitHub Actions runs all three checks for pushes to `main` and pull requests targeting `main`.

## Production

Vercel builds this repository as a Vite application. The checked-in `vercel.json` rewrites API paths to the Orbit backend service at `https://orbit-backend-txwt.onrender.com`; keep that destination aligned with the deployed backend URL when changing infrastructure.

The frontend does not hold model, database, OAuth, or connector secrets. Configure those only on the backend deployment. The browser authenticates through the backend's session cookie.
