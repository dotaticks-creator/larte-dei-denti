# L’Arte Dei Denti — clinic website

The public HTML, CSS, and JavaScript website is hosted at [dotaticks-creator.github.io/larte-dei-denti](https://dotaticks-creator.github.io/larte-dei-denti/). GitHub Pages serves these files directly.

## Run the public website

Open `index.html`, or use Node.js 20 or later for a local web server:

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
```

Open `http://localhost:3000`. The build checks public JavaScript syntax; the pages need no compilation. `npm.cmd run dev` restarts the server when files change. The server accepts a hosting platform’s `PORT` and serves an explicit list of public assets. Add new public assets to `publicFiles` in `server.cjs`.

## Inquiry delivery

The contacts are **dotaticks@gmail.com** and **0915 242 0536** (`+639152420536`). Other clinic details, hours, descriptions, and services are samples to confirm with the clinic.

By default, **Send inquiry** posts to [FormSubmit](https://formsubmit.co/) for email delivery. FormSubmit handles its own spam check and must be activated for the receiving address. The owner reported activating it; a real inbox check is still needed to verify each delivery. The return page does not prove inbox delivery or reserve an appointment.

Emails use FormSubmit’s **box** template, with Client, Phone, email, Service, Visit, Message, and Follow-up fields. JavaScript formats the date, optional details, and subject. FormSubmit controls the email’s visual styling. Keep the exact `email` field name for its Reply-To behavior. Change the form’s action, visible links, and `data-clinic-phone` / `data-clinic-email` attributes in `index.html` when changing recipients; a new email recipient needs activation. Update `_next` and `_url` if the website address changes.

**Send by text instead** opens a draft in the visitor’s messaging app. The visitor reviews and sends it; automatic SMS alerts are not configured. SMS draft support varies by device. JavaScript must load before the form’s submit button is enabled. Without JavaScript, visitors can use the direct email, call, and text links.

`backend-config.js` contains blank public Supabase settings and `inquiryStorageEnabled: false`. In this state, website inquiries continue through email and are not saved to a clinic database. When a backend has been configured and intake is enabled, `inquiry-storage.js` verifies and saves the inquiry before proceeding to the existing FormSubmit email step. A database failure preserves the visitor’s input and stops submission. A later email failure does not remove an inquiry already saved. Previous emails, calls, and text messages are not imported automatically.

Only a Supabase project URL, public publishable key (or legacy `anon` key), and public Turnstile site key belong in `backend-config.js`. Passwords, secret/service-role keys, email API keys, and Turnstile secrets must never go into frontend files, GitHub, or chat. Visitors should avoid sensitive medical details in the public inquiry form.

## Private local admin workspace

The admin workspace and its backend deployment source remain in the local, Git-ignored `admin/` folder. They are excluded from this public repository and are not served by the public website server. The local workspace connects to the same configured Supabase project as the website. Its setup guide is `admin/SETUP.md` on the clinic computer; a fresh GitHub clone does not contain this private workspace. Keep a separate encrypted private backup of that folder.

Where the private folder has been prepared, start it from the project root with `npm.cmd --prefix admin start`, then open **http://127.0.0.1:3100/** on that computer. Its local setup guide explains dependency installation, database setup, and staff access. The public website builds and runs independently of that folder.

The blank default configuration does not create an account, database, saved records, dashboard alerts, or email reply service. These require the owner’s provider setup.

## Website files and design

- `index.html`, `styles.css`, and `script.js`: content, responsive layouts, navigation, inquiry form, service chooser, and scroll animations.
- `backend-config.js` and `inquiry-storage.js`: public backend settings and optional verified inquiry storage.
- `thank-you.html`: return page after the email service processes the form.
- `assets/tooth.svg`: a vector interpretation of the supplied brand; replace it with the clinic’s original logo when available.
- `assets/clinic-interior.jpg`: [illustrative Unsplash stock image](https://images.unsplash.com/photo-1629909613654-28e377c37b09), not a photograph of this clinic.

Motion respects `prefers-reduced-motion`. Google Fonts are optional, with system font fallbacks; the photo and icon are local. The smile-goal chooser selects a form topic without replacing typed contact details or messages. CSS and JavaScript version queries in `index.html` and `thank-you.html` should be updated together when releasing interface changes.

For optional Node.js hosting, use `npm run build` and `npm start`. GitHub Pages continues to publish the static website from `main` at the repository root. No admin files or private deployment source should be added to the public branch.
