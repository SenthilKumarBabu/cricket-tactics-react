---
name: deploy-prod
description: Build and deploy Cricket Tactics to Netlify production (goes live). Use when the user wants to publish the live site.
disable-model-invocation: true
user-invocable: true
allowed-tools: Bash
---

Build and deploy Cricket Tactics to the live Netlify site (imaginative-lamington-1bdf7b.netlify.app).

## Steps

1. Run the build:
   ```
   npm run build
   ```
   If it fails, stop and report the exact error. Do not deploy.

2. Deploy to production:
   ```
   npx netlify deploy --dir=dist --prod
   ```

3. Show the live URL and confirm the deploy succeeded.
