# Setup Guide

Simple steps to get the marketplace running. You only do Steps 1-3 once.

## Step 1 - Set up the database (once)

1. Go to https://supabase.com/dashboard and open your project.
2. Click **SQL Editor** on the left menu.
3. Open the file `supabase\schema.sql` from this folder with Notepad, copy everything.
4. Paste it into the SQL Editor and click **Run**.

If it says "Success", your database is ready (tables, security rules and image storage are all created).

Note: if you set this up before, just run `supabase\schema.sql` again - it is safe to re-run and adds the newest features (offers, views, realtime notifications and blue tick verification).

## Step 1b - Turn on live notifications (once)

In Supabase go to **Database** -> **Publications**, edit the `supabase_realtime` publication and make sure `notifications` is checked. (Running the schema usually does this automatically.)

## Step 2 - Make sign-up instant (once, for testing)

1. In Supabase click **Authentication** -> **Sign In / Providers**.
2. Under **Email**, turn OFF **Confirm email** and save.
3. Now new accounts can sign in immediately without email links.

Blue tick note: the blue tick request form requires a confirmed email. With **Confirm email** OFF, new accounts are auto-confirmed and count as verified. For real email ownership verification, turn **Confirm email** ON and configure custom SMTP (for example Resend). Phone verification is manual in the admin panel, so no SMS provider is needed.

## Step 3 - Start the website

Open a terminal in this folder and run:

```
npm run dev
```

Then open http://localhost:3000 in your browser.

## Step 4 - Create your account and become admin

1. On the site click **Sign In** -> **Sign up** and create your account.
2. Back in Supabase **SQL Editor**, run this (replace YOURUSERNAME):

```sql
update public.profiles set is_admin = true where username = 'YOURUSERNAME';
```

3. Refresh the site - an **Admin** link appears in the menu.

## Step 5 - Add demo NFTs (optional)

In Supabase SQL Editor, open `supabase\seed.sql`, copy, paste and Run.
It adds 3 collections and 10 demo NFTs to the marketplace.

## Everyday use

- Start the site: `npm run dev` in this folder, open http://localhost:3000
- Admin panel: http://localhost:3000/admin
  - **NFTs** tab: upload new NFTs, edit any price, list/unlist, delete
  - **Collections** tab: create, rename, delete
  - **Users** tab: make someone admin, add ETH balance
  - **Blue Tick** tab: change the blue tick price and manually approve/decline requests (declined requests are refunded)
  - **Announcements** tab: message every user

## Notes

- The brand name is a placeholder. Change it in `lib/config.ts` (one line).
- ETH balances are simulated for testing - deposit just adds balance in the database.
- For real on-chain deposits and an inbuilt backend wallet, add `TREASURY_PRIVATE_KEY=0x…` and optionally `ETH_RPC_URL=…` to `.env.local`. The backend wallet address will appear on the Treasury page and Wallet page when `TREASURY_PRIVATE_KEY` is present.
- Login/keys live in `.env.local` - already configured, don't share that file.
