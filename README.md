# AuditBuddy — Web Skeleton

First deployable slice of the AuditBuddy rebuild. Scope, deliberately minimal:

- Landing page (`app/page.tsx`) with the real hero copy and a static illustrative
  "Evidence Card" — no live scan wired up yet.
- Health check: `GET /api/health`.
- Design tokens in `app/globals.css` (ink background, evidence-cyan accent,
  verdict colors reserved separately) — matches Module 7's design system spec.

## Stack

Next.js 15, React 19, TypeScript, Tailwind CSS v4. No database, no auth, no
AI pipeline yet — those come in next per the module roadmap (Module 12 §14).

## Local dev

```
npm install
npm run dev
```

## What's deliberately NOT here yet

- Prisma/Postgres (Module 2)
- Any real scan/analysis logic (Modules 3-6)
- Payments, registry, agent API (Modules 8-10)

Each of those layers on top of this skeleton once it's confirmed live on
Vercel — see the AuditBuddy engineering specification (Modules 1-12) for the
full target architecture.
