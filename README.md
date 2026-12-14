# Ronz Vercel

A clean, responsive, animated, clutter-free hub that automatically lists every project and live URL deployed on your Vercel account.

## Features
- **Automatic Project Sync:** Fetches all projects from Vercel's API (`v9/projects`) with pagination support and resolves each project's live URL.
- **Instant Cache + Background Refresh:** Renders cached sites immediately on open while silently syncing new deployments in the background.
- **Responsive & Animated UI:** Mobile-first pill-shaped controls, glass cards, dark/light theme support, instant search, and one-tap **Copy** or **Open** actions.
- **Zero Clutter:** Focused strictly on project names, live links, status, and quick launch actions.

## Deploy to Vercel
1. Upload or push the `ronz-vercel` folder to a Git repository or deploy directly via Vercel CLI (`vercel --prod`).
2. Your token is pre-configured as the fallback in `/api/projects.js`, and you can also set `VERCEL_TOKEN` in **Vercel Project Settings -> Environment Variables** anytime.
3. Every new site you deploy to Vercel will automatically appear on **Ronz Vercel**.

## Hiding Specific Projects
If you want to hide a test or draft project from the main list, include `hide`, `hidden`, `draft`, or `test` in its Vercel project name (for example `test-demo-hide`).
