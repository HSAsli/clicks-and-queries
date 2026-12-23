# Local static export

From the project directory, run:

```powershell
pnpm static:build
pnpm static:preview
```

Open http://127.0.0.1:4173/ and press Ctrl+C in the terminal to stop the preview.
The output is `static-site/out/`, ready for hosting at a domain root. No files are published by these commands.

The build takes a temporary SQLite snapshot and renders published content with the shared article components and styles. It copies only media referenced by the generated pages. Rebuilding replaces the generated output; never put hand-edited files in `out/`. The snapshot and build cache are private and must not be uploaded.

The homepage, About, Subscribe, and article route wrappers mirror the public app; update these files if their corresponding frontend routes change. The static export intentionally excludes Payload admin, API endpoints, and draft preview. The Subscribe form remains disabled.

The included fonts come from the Google Fonts downloads; their licenses are included in `fonts/` and in the output.
