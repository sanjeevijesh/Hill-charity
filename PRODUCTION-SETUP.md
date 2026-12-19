# HillCharity production setup

This source release targets Linux with Node 22.18 or later in the 22.x line, npm, and PostgreSQL. It includes the application and its public assets. Keep the ZIP, extracted application, setup notes, environment file, backups, logs and admin enrollment outside every public document root. Never publish the ZIP through the website. Proxy requests to Next.js and disable directory listings and static aliases to the release directory. Keep the backend and database on private interfaces.

## Install in a private release directory

1. Compare the archive SHA-256 with the supplied checksum through a trusted channel. Extract as the unprivileged application user. Run the following commands from the extracted application root.
2. Set a private file creation mask with `umask 077`. Obtain a private PostgreSQL database and separate runtime and migration credentials. Back up the existing database and test restore before migration. Create a private `.env.local` with owner-only permissions. Required settings include `DATABASE_URL`, the canonical HTTPS `SITE_URL`, `COOKIE_SECURE=true`, and `TRUSTED_CLIENT_IP_HEADER`. Configure the HTTPS proxy to overwrite this header with the actual client address. Restrict direct backend access. Supply a verified database CA for remote PostgreSQL when required. Leave gateway credentials unset for manual payments. Keep environment values in the deployment secret store and out of source control.
3. Install with `npm ci --include=dev`. Supply `MIGRATION_DATABASE_URL` privately to `npm run db:migrate`. Remove the owner credential from the web process. Grant the runtime role the necessary table/sequence privileges without DDL or database-owner privileges. Verify the seed content and approved beneficiaries in staging before accepting funds.

## Admin username and password

From Windows Command Prompt or a terminal on the deployment host, run:

```
npm run admin -- add finance-admin
npm run admin -- replace finance-admin
```

Use the first command to add a username and the second to replace its password. Choose the username yourself. Enter a fresh password twice at the hidden prompts. The command saves a salted scrypt hash in PostgreSQL. The first database-managed account switches login to the managed accounts in this database. Add every intended administrator during cutover. Replacing a legacy account with the same username is supported. Existing sessions for a replaced account become invalid. Set a random 32-byte or longer SESSION_SECRET in private host configuration before starting production. Database-managed accounts use username and password only. Limit admin access to trusted staff and networks.

## Build, start and verify

Run `npm run build`, then `npm start` under an unprivileged service supervisor with automatic restart, the private application directory as its working directory, and persistent secrets. Default bind is loopback port 3000. Put HTTPS on the reverse proxy. Keep any uploaded media on persistent private storage or configure the supported object store. Retain the previous release for rollback. Share verified configuration between releases.

Verify the homepage and donation form, admin password login, sign-out, session revocation and report exports. Verify anonymous report access returns 401. Confirm the public URL serves no environment files, Git directory, enrollment material, build manifests containing private paths, SQL dumps, setup notes or ZIP archives. Review proxy and error responses for absolute paths. Keep passwords and bank evidence out of logs.

## Payment release gates

Obtain independent written approval for the displayed bank account and the individual UPI payee. Have staff verify a small authorized transfer in each receiving account and match reference, amount, method, payer and beneficiary. Opening the QR or submitting a UTR must leave financial reports unchanged. Only an authenticated reviewer can confirm a settled credit. Verify the payment appears exactly once. Keep an independent bank reconciliation record. Rotate any credential previously exposed in screenshots. Review open dependency alerts against the final lockfile and check the production host before opening public donations.

If validation fails, stop accepting donations and restore the previous application release. Preserve the production database and bank records. Never restore an older database over new payments without reconciliation.
