# L’Arte Dei Denti — sample clinic website

Open `index.html` in a browser. No installation or build step is needed.

- `index.html`: page content, sample services, contact details, and opening hours.
- `styles.css`: colors, typography, layout, and responsive styles.
- `script.js`: mobile navigation, service selection, FAQs (native HTML), and inquiry preparation with email/text links and a copy option.
- `assets/tooth.svg`: a simple vector interpretation inspired by the supplied branding. Replace it with the original clinic logo when its image file is available.
- `assets/clinic-interior.jpg`: illustrative stock image from Unsplash, https://images.unsplash.com/photo-1629909613654-28e377c37b09 . It is not a photograph of the actual clinic.
- `server.cjs`: a dependency-free Node.js server for Airo/GoDaddy hosting. It serves only the website's public files.
- `package.json` / `package-lock.json`: Node.js startup and build configuration.

The current inquiry contacts are **0915 242 0536** (`+639152420536`) and **dotaticks@gmail.com**, as supplied by the site owner. Update the visible contact links and the form's `data-clinic-phone` / `data-clinic-email` attributes in `index.html` to change recipients. The address, opening hours, service menu, and descriptive clinic content remain samples; confirm them with the clinic.

Visitors can call, text, or email directly, or fill out the inquiry form and choose **Email inquiry** or **Text inquiry**. These links open the visitor's own app with a draft; the visitor must review and send it. There is no inquiry-processing backend, automatic email/SMS delivery, delivery confirmation, or appointment reservation. A compatible email or messaging app is required. SMS body prefilling varies by device, so the complete message remains readable and copyable if a device ignores the body or cannot open the app. The form does not save inquiry details to this repository or browser storage. Do not add secret API keys to frontend JavaScript.

Google Fonts are optional and require internet access. Local system fonts are used as a fallback; the website image and icon are saved locally.

## Node.js hosting and local preview

The website also runs as a Node.js app for GoDaddy Airo's GitHub import. Use Node.js 20 or later. No third-party dependencies are needed.

```sh
npm ci
npm run build
npm test
npm start
```

Open `http://localhost:3000`. Hosting platforms set `PORT` automatically; the server reads that value and listens on `0.0.0.0`. The build command checks server syntax; the static files need no compilation. `npm run dev` starts the same server with automatic restarts on file changes. When adding a new website asset, add its public URL, file path, and content type to `publicFiles` in `server.cjs`.

In Airo, import `dotaticks-creator/larte-dei-denti` on branch `main`. The build command is `npm run build` and the start command is `npm start`. For an existing imported project, use its GitHub panel to **Pull from remote**, then retry the preview and publish when ready. The current app needs no environment secrets. GitHub Pages continues to serve `index.html` directly.
