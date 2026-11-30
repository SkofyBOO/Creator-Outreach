# Creator Outreach

Shared tracker for reaching out to Roblox content creators: statuses per campaign, notes, follow-ups, owners, favorites, message templates, and Excel export.

## How it works
- **Page:** `index.html`, served by Firebase Hosting at https://creator-outreach-cad37.firebaseapp.com (every push to `main` deploys automatically via `.github/workflows/deploy.yml`; the old GitHub Pages address redirects there).
- **Sign-in:** Google, through Firebase Authentication (`firebase-config.js`, `shim.js`).
- **Data:** Cloud Firestore. The creator list and all outreach data live there, not in this repository.
- **Access:** `firestore.rules` (also published in the Firebase console). People are added from the page's **👥 Access** button:
  - **Owner:** everything, including who has access.
  - **Admin:** campaigns, settings, creators, classification, owners list, imports. Everything except access.
  - **Creator Manager:** statuses, notes, follow-ups, owners, video links, favorites, usernames; can add creators.
  - **Viewer:** read only (can download Excel).
  - Anyone else: nothing.

The Firebase web config in `firebase-config.js` is public by design; access is enforced by the security rules.
