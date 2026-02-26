---
name: deploy-preview
description: Build and deploy Cricket Tactics to Netlify as a draft preview. Does NOT go live. Use when the user wants to test before publishing.
disable-model-invocation: true
user-invocable: true
allowed-tools: Bash
---

Build and deploy Cricket Tactics as a Netlify draft preview (not live).

## Steps

1. Run the build:
   ```
   npm run build
   ```
   If it fails, stop and report the exact error. Do not deploy.

2. Deploy as preview:
   ```
   npx netlify deploy --dir=dist
   ```

3. Show the preview URL from the output and note it is a draft (not the live site).
