# trip-sync

Cloudflare Worker + KV that stores the shared state of `lisbon.html` (tasks, ideas, bookings, expenses).
Deployed by `.github/workflows/deploy-worker.yml` on every push to `worker/**` (or manually: Actions → deploy-worker → Run workflow).

Repo secrets needed (Settings → Secrets and variables → Actions):

| Secret | What |
|---|---|
| `CLOUDFLARE_API_TOKEN` | API token with **Workers Scripts: Edit** and **Workers KV Storage: Edit** |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account id |
| `TRIP_PASSCODE` | Any long random string. This is the "קוד סנכרון" typed in the page |

After the first run the worker lives at `https://trip-sync.<your-subdomain>.workers.dev`.
Setup link for a phone: `https://liornim.github.io/Trip_pack/lisbon.html#api=<worker url>&k=<passcode>`
