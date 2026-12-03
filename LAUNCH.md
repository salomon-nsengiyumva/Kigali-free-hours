# Taking Kigali Free Hours public

Read this top to bottom. Items marked **must** block a public launch.

## 1. Content (the real product)
- **must** Verify places in `/admin`. Every place starts hidden (`active: false`). Visit or call it and confirm opening hours, price range, coordinates and, ideally, phone/WhatsApp. Tick **Verified** only after that. Start with the 15 to 20 places you would send a friend to; a small true list beats a big wrong one.
- **must** Add real photos (upload in `/admin`, JPG/PNG/WebP up to 2 MB) that you took or have permission to use. Do not copy photos from Google or other sites.
- **must** Add the exact Google Maps link for each place (open the place in Google Maps, Share, Copy link).
- Add phone/WhatsApp numbers only after the venue agrees to receive booking requests this way. Numbers are digits with country code, for example `250788123456`.
- Events: add only events you checked with the organiser.
- Ask a Kinyarwanda speaker and a French speaker to read `client/src/i18n/rw.js` and `fr.js`. Place descriptions and tips are still English.

## 2. Hosting (one service, with a disk that survives restarts)
The server stores places, plans, votes, events and uploaded photos in a SQLite file and a folder. **Free hosting that wipes its disk on restart will erase them.** Use a host with a persistent disk (Render paid web service with a disk, Fly.io volume, or any small VPS).

The repo includes a `Dockerfile`. It builds the website and serves it together with the API, so there is one address and no CORS setup.

Settings on the host:
- Mount the persistent disk at `/data`.
- Environment variables: `ADMIN_PASSWORD` (long, unique), `ANTHROPIC_API_KEY` (optional), `DB_FILE=/data/kfh.db`, `UPLOAD_DIR=/data/uploads`. Do **not** set `INCLUDE_UNVERIFIED`.
- Health check path: `/api/health`.
- Back up `/data` regularly (copy `kfh.db` and `uploads/`). `/admin` also has an export button for places.

Then: connect a domain (a `.rw` domain is registered through a Rwanda registrar; ask your host how to point it), and make sure HTTPS is on. Geolocation and sharing need HTTPS.

## 3. Safety and legal
- Privacy notice page: say what you store (plans, anonymous counters, votes deleted after 30 days) and that you use no cookies, no ads and no accounts. Have a local lawyer check it against Rwanda's data protection law (Law No 058/2021).
- Keep "estimates, check before you pay" wording for fares and spend.
- Emergency numbers come from gov.rw/emergency. Re-check them before launch.
- Never publish the admin password. Change it if a teammate leaves.
- Consider a business or tourism licence question with RDB if you take bookings or commissions later.

## 4. Quality gate before you announce
1. `npm test` passes (113 server, 32 client).
2. Make 10 plans in each language on a phone, over mobile data, at different times of day.
3. Open every place's Maps link and phone/WhatsApp link yourself.
4. Print one plan to PDF and read it.
5. Try `/admin` from a different device with a wrong password (it must refuse) and the right one.
6. Ask five real visitors or colleagues to use it without help and watch where they hesitate.

## 5. After launch
- Watch `/admin` Insights weekly: places that are often removed or swapped out are probably wrong; fix them first.
- Keep a visible "Report a problem" contact (email or WhatsApp) in the footer.
- Add partners one at a time: a restaurant that confirms WhatsApp bookings, a hotel with a day pass, a ride service.
- **Live fares** (Yego, MOVE): only add after you have an official link or API agreement. Until then fares stay clearly marked as estimates.
- Monitoring: a free uptime check on `/api/health` that emails you.

## 6. Money (when you are ready)
Ideas that fit the product: verified-place listing for venues, featured events, commission on confirmed bookings via a partner, sponsored layover guides for the airport or airlines. Ask venues first; do not take payments in the app until you have a licensed payment partner.
