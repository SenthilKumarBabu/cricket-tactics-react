---
name: deploy
description: Build and deploy Cricket Tactics to Netlify. Use /deploy-preview for a draft or /deploy-prod to go live.
disable-model-invocation: true
user-invocable: true
argument-hint: [preview|prod]
allowed-tools: Bash
---

Deploy Cricket Tactics to Netlify.

- If the argument is `prod` or `production`, run:
  ```
  npm run build && npx netlify deploy --dir=dist --prod
  ```
- Otherwise (no argument or `preview`), run:
  ```
  npm run build && npx netlify deploy --dir=dist
  ```

If the build fails, stop and report the error. Do not deploy.
After success, show the URL from the Netlify output.
