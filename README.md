# L’Arte Dei Denti clinic website

Public website: https://dotaticks-creator.github.io/larte-dei-denti/

HTML, CSS, and JavaScript provide the clinic website, gallery, service information, appointment request page, and private booking-status lookup. The private application uses **Node.js, Express, and MySQL/MariaDB**. The earlier Supabase implementation is retained only as local legacy source; it is not the active backend.

## Run the public website

Use Node.js 22 or later for the complete system. The public static server also supports Node.js 20.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
```

Open http://127.0.0.1:3000/. `server.cjs` serves an explicit list of public files and proxies **only** `/api/public/` to the private Express API. It never serves `admin/`, staff API routes, database configuration, or uploads. It strips staff cookies from public API requests. `CLINIC_API_ORIGIN` defaults to `http://127.0.0.1:3001`.

## Private admin and database

The entire `admin/` folder is Git-ignored and must remain off GitHub. It includes the Express API, MySQL schema, private file storage, staff interface, tests, and local setup guide. A fresh clone of this public repository does not contain it. Keep a separate encrypted private backup.

On the clinic computer, read `admin/SETUP.md`. After configuration, double-click `admin/START-SYSTEM.cmd` to start the website, API, and local admin, or use the commands in that guide. The admin opens at http://127.0.0.1:3100/ and binds only to this computer.

The system includes password and authenticator sign-in, staff roles, booking approvals/rejections/rescheduling/cancellation, weekly schedules/date exceptions, patient contact records, clinical entries, private attachments, inquiry follow-up, email replies, and dashboard alerts. Records are stored in MySQL, never in GitHub or browser local storage.

## Connect the live website

GitHub Pages serves static files and cannot run Express or MySQL. The public site needs an independently hosted **HTTPS Express API** for real online availability, booking, and database inquiry capture. Keep backend source private when deploying it.

Only edit the public API origin in `backend-config.js`:

```javascript
window.CLINIC_BACKEND = Object.freeze({
  apiBaseUrl: 'https://YOUR_PRIVATE_API_HOST',
  inquiryStorageEnabled: true
});
```

The API must allow the exact origin `https://dotaticks-creator.github.io`. No repository path belongs in that origin. Blank `apiBaseUrl` uses the same-origin proxy on local Node hosting. On GitHub Pages, a blank origin keeps booking unavailable with direct-contact alternatives; ordinary FormSubmit email inquiries remain enabled. Configured API failures preserve inputs and never produce a false booking confirmation or silently skip database inquiry storage.

Never publish MySQL credentials, `APP_ENCRYPTION_KEY`, staff passwords, SMTP passwords, uploads, or patient information. They belong in the ignored private backend environment and database.

## Booking and contact behavior

- Patients select a service, an available date/time, and contact details. The backend checks the entire service duration inside a transaction to prevent overlapping reservations.
- A booking reference and private access code are issued after the database saves the request. **Pending is not an approved appointment.** Staff decisions update the tracked status.
- A private status link keeps the access code in its URL fragment; the status page removes it from browser history and submits the lookup through POST. Keep the code private. Public status responses contain no patient contact details.
- Booking times use Philippine time, UTC+8. The initial sample calendar is one shared clinic calendar with 30-minute slot intervals; service durations can differ.
- Email booking receipts, decisions, and admin replies require the private SMTP configuration. Saving a booking does not prove email delivery.
- The homepage inquiry form retains FormSubmit’s boxed email template for **dotaticks@gmail.com**. With the API connected, it saves the inquiry before continuing to FormSubmit. The owner previously reported activating FormSubmit.
- Phone: **0915 242 0536** / **+639152420536**. Text links open a draft in the visitor’s messaging app; automatic SMS is not configured.

## Clinic content

The clinic address, hours, services, dentist biography, and testimonials still require owner confirmation. Testimonial cards are explicitly labelled illustrative samples. The Google Maps preview shows a sample city area, not a confirmed clinic location; edit `data-map-query` and the visible location text after confirming the address.

The gallery uses stock inspiration photographs, labelled accordingly. Added photos: [Kari Bjorn Photography](https://unsplash.com/photos/a-dental-room-with-a-desk-and-chairs-Fdku_oMrDvk) and [Katarzyna Zygnerska](https://unsplash.com/photos/gloved-hand-holding-dental-examination-tools-98eodnv1abo) on Unsplash. The original clinic image is also illustrative. No stock photograph is presented as an actual patient or dentist.

Layouts support desktop and mobile, keyboard operation, native form controls, and reduced-motion preferences. Local gallery files load without third-party image requests; Google Maps loads only after the visitor chooses to view it.
