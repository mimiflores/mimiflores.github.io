# mimi flores — personal site

A woodblock-print sea built on the golden ratio. Plain HTML/CSS/JS, no build step.

| file | what it is |
|---|---|
| `index.html` + `wave.js` | homepage: the golden spiral drawn as a breaking wave; clicks count up the Fibonacci numbers and show F(n)/F(n-1) closing in on φ |
| `projects.html` | projects tiled as a golden rectangle (8, 5, 3, 2, 1, 1) |
| `up-to.html` | "what im up to" updates — edit the `POSTS` list at the bottom of the file |
| `life.html` + `photos/` | "life!" photo wall — drop images in `photos/`, then add a line per photo to the `PHOTOS` list at the bottom of the file. Click a photo to open it full size (arrow keys flip through). |
| `contact.html` | links — fill in LinkedIn / GitHub |
| `style.css` | shared colors, fonts, nav, bottom waves |

## Put it online (GitHub Pages)
1. Create a **public** repo named exactly `YOUR-USERNAME.github.io`.
2. Upload these files to it (Add file → Upload files), plus your `resume.pdf` and the `photos` folder.
3. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save.
4. In a minute or two it's live at `https://YOUR-USERNAME.github.io`.

## Edit locally
Open the folder in VS Code, install the **Live Server** extension, right-click `index.html` → *Open with Live Server*. Save, commit, push — the site updates itself.

## Easy tweaks
- Colors: the `:root` block at the top of `style.css`.
- Name: search for `mimi flores` across the files.
- Spiral size/position: `buildSpiral()` in `wave.js`.

**Photo tip:** phone photos are huge — resize to about 1600px on the long side (Preview → Tools → Adjust Size on a Mac) so the page loads fast. File names are case-sensitive online: `IMG_1.JPG` ≠ `IMG_1.jpg`.
