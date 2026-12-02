# L’Arte Dei Denti — sample clinic website

Open `index.html` in a browser. No installation or build step is needed.

- `index.html`: page content, sample services, contact details, and opening hours.
- `styles.css`: the ivory/gold/green design system, responsive components, footer contact cards, and motion styles.
- `script.js`: mobile navigation, service selection, inquiry validation, optional text-message drafts, and one-time scroll reveals.
- `thank-you.html`: the return page after the email form service processes a submission.
- `assets/tooth.svg`: a simple vector interpretation inspired by the supplied branding. Replace it with the original clinic logo when its image file is available.
- `assets/clinic-interior.jpg`: illustrative stock image from Unsplash, https://images.unsplash.com/photo-1629909613654-28e377c37b09 . It is not a photograph of the actual clinic.
- `server.cjs`: a dependency-free Node.js server for Airo/GoDaddy hosting. It serves only the website's public files.
- `package.json` / `package-lock.json`: Node.js startup and build configuration.

The current inquiry contacts are **0915 242 0536** (`+639152420536`) and **dotaticks@gmail.com**, as supplied by the site owner. Update the visible contact links, the form's email `action`, and its `data-clinic-phone` / `data-clinic-email` attributes in `index.html` to change recipients. A new email recipient needs FormSubmit activation again. The address, opening hours, service menu, and descriptive clinic content remain samples; confirm them with the clinic.

**Send inquiry** submits the form using a real HTTPS POST to [FormSubmit](https://formsubmit.co/) for delivery to **dotaticks@gmail.com**. It works on GitHub Pages and without JavaScript. FormSubmit supplies the spam check and email handling; the website has no email API keys. The owner must activate the form through FormSubmit's one-time confirmation email before inbox delivery is active. Submit a clearly labelled setup test, check the inbox/spam folder, click **Activate Form**, and then submit another test to verify delivery. Activation has not been independently confirmed by this repository's tests.

The form retains FormSubmit's default spam protection and includes a honeypot. After processing, it returns to `thank-you.html` on the GitHub Pages website. If the domain changes, update the form's `_next` and `_url` URLs. FormSubmit processes submitted names, phone numbers, optional email addresses, service/date preferences, and messages; ask visitors to avoid sensitive medical details. The return page does not prove inbox delivery or reserve an appointment.

New admin notification emails use FormSubmit's supported **box** template, which separates each label/value into its own block. The fields are ordered as Client, Phone, email, Service, Visit, Message, and Follow-up. With JavaScript, the preferred date is written in full, empty optional details have clear fallbacks, and the clinic-branded subject includes the inquiry topic. The exact `email` field name is preserved for FormSubmit's Reply-To behavior; when it is omitted, the follow-up note directs the admin to the client's phone. Without JavaScript the same boxed template is used with the original date value and a general follow-up note. The provider controls the email's visual styling; custom clinic-colored HTML is not sent by this setup. Inbox rendering and delivery must be checked with a real submission separately from local payload tests.

The **Send by text instead** option still opens the visitor's messaging app with an inquiry draft addressed to **0915 242 0536**. They must review and send it. SMS body prefilling varies by device. **Automatic SMS notifications are not configured**; the owner chose email delivery first. A separate SMS service/account would be needed for automation. Inquiry details are not saved in the repository or browser storage. Do not add secret API keys to frontend JavaScript.

Google Fonts are optional and require internet access. Local system fonts are used as a fallback; the website image and icon are saved locally.

Motion respects `prefers-reduced-motion`, including preference changes while the page is open. Content stays available without JavaScript, and keyboard focus reveals off-screen animated sections immediately. CSS and JavaScript asset URLs use a version query in `index.html` and `thank-you.html`; update these versions together for future design releases so cached styles do not mix with new markup.

The optional smile-goal chooser helps visitors select an inquiry topic; it does not recommend treatment. Its continue button selects the matching service in the existing inquiry form without replacing typed contact details or messages. A three-step guide explains the inquiry/visit process. On phone screens, a quick inquiry shortcut appears after the hero and hides near the contact section or while the menu/form is active. Progress and reveal effects use browser APIs without an animation library. Without JavaScript the chooser and shortcut remain hidden; the main inquiry form and visit guide stay available.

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
