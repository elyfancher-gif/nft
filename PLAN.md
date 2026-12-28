# NFT Marketplace - Project Plan

## Goal
Professional NFT marketplace website, inspired by nuvixart.com (original design, NOT a copy).

## Decisions (final)
- Frontend: Next.js (App Router) on Vercel (free, auto SSL, CDN)
- Backend: Supabase (Postgres + Auth + Storage) - handles concurrent sign-ups
- Auth emails: Resend (free tier) to avoid Supabase rate limits
- Domain: Hostinger domain, DNS pointed to Vercel
- Staging first: staging.<domain> -> test -> promote to main domain
- Admin: no-code dashboard at /admin (edit NFTs, collections, users via forms)
- Users: sign up, upload their own NFTs (image, title, description, price)

## Build steps (tomorrow)
1. Scaffold Next.js app in this folder
2. Supabase schema: profiles, nfts, collections + RLS + storage bucket
3. Auth flows (sign up / sign in / sign out)
4. Pages: landing, explore, NFT detail, create/upload, profile, admin
5. Local test run
6. Deploy staging -> test -> main domain

## Bring tomorrow
- Domain name (www or root)
- Supabase project URL + anon key
- Vercel account
- Hostinger hPanel DNS access
- Brand name / logo / color preference (or pick dark navy + blue)

## Notes
- Node.js installed on this PC (v26). Git not installed.
- nuvixart research (optional): HAR export + saved pages after login can be dropped in a folder.
- No purchases needed. No "bulletproof" hosting - use reputable hosts.
