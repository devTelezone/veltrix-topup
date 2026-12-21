# VELTRIX-TOPUP — GitHub + Cloudflare Pages

Ei folder-ta GitHub-e upload kore Cloudflare Pages-e deploy korar jonno ready.
Render ba `server.js` ar lagbe na. Tar kaj ekhon `public/_worker.js` kore.

## Folder-e ki ache

```
public/
  _worker.js     <- server.js-er Cloudflare version (admin API + GitHub save)
  _routes.json   <- kon URL gulo worker chalabe (baki file free static)
  index.html     <- apnar home page
  admin.html     <- admin panel  (yoursite.pages.dev/admin)
  account.js     <- site name + Telegram link
  wallet.jpg, andmoney.jpg, veltrix-logo.png, veltrix-icon.png
```

### Apnar nijer chobi gulo `public/` folder-e rakhun
Ei nam gulo hubohu thakte hobe (index.html ei nam use kore):

`main_logo.jpg`, `Banner_1.jpg`, `Banner_2.jpg`, `Banner_3.jpg`, `FF_LIKES.jpg`,
`UID_TOPUP__BD_.jpg`, `WEEKLYMONTHLY.jpg`, `WEEKLY_LITE.jpg`, `LEVEL_UP_PASS.jpg`,
`INDONESIA_SERVER.jpg`, `uid checker.jpg`, `Notification.jpg`

Pore admin panel theke ei chobi gulo bodlano jabe, tai code chhuye na.

---

## Dhap 1 — GitHub

1. **Duita repo** banan:
   - `veltrix-topup` -> site-er code. Ei folder-er shob file upload korun (`public` folder shoho).
   - `veltrix-data` -> **Private**. Banate "Add a README file" tick din. Admin theke save howa chobi ar setting ekhane jomba hobe.
2. Token banan: GitHub -> Settings -> Developer settings -> Personal access tokens -> **Fine-grained tokens** -> Generate.
   - Repository access: **Only select repositories** -> `veltrix-data`
   - Permissions -> Repository permissions -> **Contents: Read and write**
   - Token-ta copy kore rakhun (ek-bar-i dekha jay).

> Keno duita repo? Ek repo-te rakhle admin-e prottek save-e Cloudflare notun build chalabe (build quota shesh hoy).
> Ek repo-i chaile: Cloudflare Pages -> Settings -> Builds -> Branch control -> Preview branches = **None**, ar `FFX_BRANCH` = `ffx-data` rakhun.

## Dhap 2 — Cloudflare Pages

1. Cloudflare -> **Workers & Pages** -> Create -> **Pages** -> **Connect to Git** -> `veltrix-topup` select.
2. Build settings:
   - Framework preset: **None**
   - Build command: *(khali)*
   - Build output directory: **public**
3. Save and Deploy.

## Dhap 3 — Variables (Settings -> Variables and Secrets -> Production)

| Name | Value | Type |
|---|---|---|
| `FFX_PASS` | admin panel-er password (shokto kichu din) | Secret |
| `FFX_G` | GitHub token (Dhap 1) | Secret |
| `FFX_REPO` | `apnar-username/veltrix-data` | Text |
| `FFX_BRANCH` | `main` | Text |

Variable add korar por **Deployments -> Retry deployment** (ba notun commit push) korun, tahole kaj shuru hobe.

## Dhap 4 — Admin panel

`https://apnar-site.pages.dev/admin` -> `FFX_PASS` diye login. Chobi, text, package, banner, Telegram link shob ekhan theke bodlano jay.
Save korle shob `veltrix-data` repo-te jomba hoy, tai deploy korleo haray na.

---

## Jene rakhun

- Admin-e save korar por onno visitor-der kache **~30 second**-er moddhe update dekha jay.
- Cloudflare **Free plan-e Worker-er CPU limit 10ms**. Sob kichu customize kora thakle notun deploy/cold start-er pore prothom request-e kokhono kokhono `Error 1102` ashte pare. Hole: ekbar page reload korun, ba **Workers Paid ($5/mas)** nin — shomosha thakbe na.
- Password 5 bar bhul dile 15 minute lock hoy.
- `index.html` bodle Cloudflare redeploy korle 5 minute-er moddhe worker notun file dhore.
- Error "GitHub repo khali" ashle `veltrix-data` repo-te ekta README file add korun.
- Error "GitHub token ... thik nei" ashle token-er Contents: Read and write permission ar repo select check korun.
- Notun domain connect: Pages -> Custom domains.
