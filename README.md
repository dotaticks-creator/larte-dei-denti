# L’Arte Dei Denti — sample clinic website

Open `index.html` in a browser. No installation or build step is needed.

- `index.html`: page content, sample services, contact details, and opening hours.
- `styles.css`: colors, typography, layout, and responsive styles.
- `script.js`: mobile navigation, service selection, FAQs (native HTML), and inquiry preparation with email/text links and a copy option.
- `assets/tooth.svg`: a simple vector interpretation inspired by the supplied branding. Replace it with the original clinic logo when its image file is available.
- `assets/clinic-interior.jpg`: illustrative stock image from Unsplash, https://images.unsplash.com/photo-1629909613654-28e377c37b09 . It is not a photograph of the actual clinic.

The current inquiry contacts are **0915 242 0536** (`+639152420536`) and **dotaticks@gmail.com**, as supplied by the site owner. Update the visible contact links and the form's `data-clinic-phone` / `data-clinic-email` attributes in `index.html` to change recipients. The address, opening hours, service menu, and descriptive clinic content remain samples; confirm them with the clinic.

Visitors can call, text, or email directly, or fill out the inquiry form and choose **Email inquiry** or **Text inquiry**. These links open the visitor's own app with a draft; the visitor must review and send it. There is no backend, automatic email/SMS delivery, delivery confirmation, or appointment reservation. A compatible email or messaging app is required. SMS body prefilling varies by device, so the complete message remains readable and copyable if a device ignores the body or cannot open the app. The form does not save inquiry details to this repository or browser storage. Do not add secret API keys to frontend JavaScript.

Google Fonts are optional and require internet access. Local system fonts are used as a fallback; the website image and icon are saved locally.
