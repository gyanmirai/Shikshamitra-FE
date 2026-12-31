# Balanced Academic Dashboard preview

This synthetic fixture mounts the actual Academic Dashboard entry, existing theme, Redux API, staff permissions and Balanced presentation. It does not connect to a live school.

Start the local fixture from the frontend worktree.

```powershell
node node_modules/vite/bin/vite.js --config e2e/fixtures/academic-dashboard-balanced/vite.config.mts
```

Open `http://127.0.0.1:4641/`. In a second terminal, run the focused browser verification.

```powershell
node e2e/fixtures/academic-dashboard-balanced/check.mjs
```

Screenshots are written to the ignored `.artifacts/academic-dashboard-balanced/` directory. The fixture's API responses use synthetic school data, including the dependent Class and Division choices.
