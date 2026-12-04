# Finance list loading fixture

Runs the production Refund, Adjustment, Concession and Charges tables and the shared academic filters against synthetic, manually delayed query hooks. No backend calls or writes.

Start from the frontend root:

```powershell
node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vite/bin/vite.js --config e2e/fixtures/finance-list-loading/vite.config.mts
```

Open http://127.0.0.1:4252. Initial counts show '-' and the table and Class/Division fields skeleton. Resolve class and division releases the reference loaders. Resolve request returns counts and rows, including legitimate zero counts. Switch status tabs to hold another request: known counts stay visible while rows skeleton. Resolve request shows the new result. Refresh request repeats the loading state without losing counts. Change medium resets counts to '-' and reloads references for another scope. Repeat on all four workspaces and in both themes.

## Charges filters

Open `http://127.0.0.1:4252/?chargeFilters` and choose **Charges** for synthetic category,
date, search, and status fixtures. Select **Resolve class and division** to use the Class
and Division controls with those filters.
