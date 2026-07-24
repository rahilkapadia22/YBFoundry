# YB Venture Foundry

Vercel migration of the YB Venture Foundry website. The frontend is an exact capture of the owner-provided Replit deployment, with the Replit badge removed and the application form connected to a secure Vercel server function.

## Application storage

1. Run [`db/schema.sql`](db/schema.sql) in the Supabase SQL editor.
2. Configure `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in Vercel for Production, Preview, and Development.
3. The browser posts to `/api/applications`; only the server function can write to the RLS-protected table.

The publishable key is intentionally not shipped to the browser because this site does not need direct client-side database access.

## Application email notifications

The application API can send a notification email after a valid application is saved.

Configure these Vercel environment variables for Google SMTP:

```sh
APPLICATION_NOTIFICATION_EMAIL=admin@ybventurefoundry.com
APPLICATION_NOTIFICATION_FROM="YB Venture Foundry <admin@ybventurefoundry.com>"
SMTP_USER=admin@ybventurefoundry.com
SMTP_APP_PASSWORD=your-google-app-password
```

Use `admin@ybventurefoundry.com` as the notification recipient until `info@ybventurefoundry.com` is confirmed as a Gmail alias. If SMTP credentials are missing, applications still save to Supabase, but email delivery is skipped and logged. `RESEND_API_KEY` is also supported as a fallback transactional email provider.

## Local development

```sh
vercel dev
npm test
```

Use `.env.example` as the environment variable template. Never commit real keys.

## Refreshing the captured frontend

`work/build-frontend.mjs` downloads the owner-provided deployed frontend and replaces its placeholder form handler with the Vercel API call. Run it only while the Replit source deployment is still available.
