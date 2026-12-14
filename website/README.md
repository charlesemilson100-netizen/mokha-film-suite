# Mr RE — Charles Emilson personal site

Premium cinematic portfolio + Video Copilot–style admin for **Charles Emilson** (MOKHA FILM).

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- Local seed content (works without external services)
- Sanity schemas + `/studio` when project ID is configured (**no Supabase**)
- Custom `/admin` dashboard (VC-inspired)
- YouTube / Vimeo embeds with custom poster overlay
- Locales: English (default), Russian, French, Haitian Creole
- Deploy on Vercel

## Quick start

```bash
cd website
cp .env.example .env.local
npm install
npm run dev
```

- Public site: [http://localhost:3000/en](http://localhost:3000/en)
- Admin: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)  
  Default: `charles` / `mokhafilm` (override with env)
- Sanity Studio: [http://localhost:3000/studio](http://localhost:3000/studio) (after setting project ID)

## What you can customize in `/admin`

- Brand names, hero copy, showreel YouTube ID, poster
- WhatsApp / Telegram / email / phone / Instagram / YouTube
- SEO title & description
- Google Analytics & Meta Pixel IDs
- Homepage section visibility
- Theme accent colors
- Inquiry inbox (from contact form)
- Project / service overview (full CMS edit via Sanity when connected)

## Content notes

- Seed portfolio includes only known/public creative areas (TET KAFOU, MEDIASCOPE, Altai concepts, AI works, etc.)
- Cover images are **temporary placeholders** — replace with authentic media
- Testimonials stay hidden until real entries exist
- Do not invent clients, awards, or contact details

## Vercel deploy

1. Import this `website` folder as a Vercel project (Root Directory: `website`) — or extract to a dedicated `mr-re` GitHub repo
2. Set env vars from `.env.example`
3. Create a Sanity project, paste `NEXT_PUBLIC_SANITY_PROJECT_ID`, deploy schemas
4. Prefer Sanity for production writes (serverless filesystems are ephemeral)

## Handoff checklist for Charles

- [ ] Mr RE logo / favicon
- [ ] Showreel YouTube ID
- [ ] Real set / BTS photographs
- [ ] WhatsApp, Telegram, email, phone
- [ ] Replace placeholder covers with authentic stills
- [ ] Sanity + Vercel accounts
- [ ] Change admin password

## Scripts

- `npm run dev` — development
- `npm run build` — production build
- `npm run start` — start production server
