# SlotKeeper

Appointment booking for a small business (a clinic, salon or tutor), built with the MERN stack
and TypeScript.

Customers pick a free time slot and book it without creating an account. The owner logs in to
see the day's appointments and to set opening hours, slot length and holidays.

**Live demo:** https://slotkeeper-jjuw.onrender.com

The demo runs on a free plan that sleeps when nobody is using it, so the first visit can take
about a minute to open. It has sample appointments, and anything booked there is real demo
data. The owner login for the demo is shared with reviewers separately, not in this
repository.

![Booking page](docs/screenshots/01-booking-page.png)

## Contents

1. [The problem](#the-problem)
2. [Features](#features)
3. [Technologies](#technologies)
4. [Architecture](#architecture)
5. [Setup and installation](#setup-and-installation)
6. [Running the application](#running-the-application)
7. [API reference](#api-reference)
8. [Testing](#testing)
9. [Screenshots](#screenshots)
10. [Validation and error handling](#validation-and-error-handling)
11. [Bugs found and fixed](#bugs-found-and-fixed)
12. [Decisions and trade-offs](#decisions-and-trade-offs)
13. [Known limitations](#known-limitations)
14. [What I would improve next](#what-i-would-improve-next)
15. [AI development experience (Code0)](#ai-development-experience-code0)

## The problem

Small businesses often take appointments by phone or WhatsApp. That leads to three problems:

- two people are promised the same time,
- the owner has to answer "are you free at 4?" all day,
- customers cannot see what is free outside working hours.

SlotKeeper gives the business one booking page. It only offers times that are really free, and
it guarantees that a slot can never be booked twice, even if two people press "Book" at the
same moment.

## Features

**For customers (no account needed)**

- See the next 14 days; closed days and holidays cannot be picked.
- See every slot of a day, grouped into morning, afternoon and evening; taken and past slots
  are shown but disabled.
- Book with name and mobile number. The page then becomes one confirmation card: the booked
  time on the dial and in large type, then the card opens to show the name, the 8-character
  booking code with a "Copy code" button, and an "Add to Google Calendar" link.
- Find a booking again with booking code + mobile number, and cancel it (after confirming).
- Optional "remember my name and number on this device", so the next booking is faster.
- Clear messages when something is wrong, including "that slot was just taken".

**For the owner (login required)**

- Dashboard in two halves, like the booking page. The stage shows one day (today, or a
  chosen date): the dial with a peg for every visit, the next visit in large type with how
  long until it starts, and how much of the day is done.
- Beside it the appointments along a time line, grouped by day: everything upcoming, or one
  date; search by name, phone number or booking code. The four counts (all, booked,
  completed, cancelled) are also the status filter. Today's list has a "now" marker and the
  next visit is marked. Pointing at a visit turns the dial's shadow to it.
- Mark an appointment completed (only after it has started) or cancel it (after confirming).
- Settings: business name, slot length, opening hours for each weekday, holidays. The stage
  previews one weekday on the dial from what is in the form, before it is saved: change a
  time or the slot length and the pegs change. Each day has a bar showing its open hours,
  and the page shows when there are unsaved changes.

**Design**

- The booking page shows the day as a 3D clock dial (three.js). Every time is a peg standing
  where the hour hand would point: free times stand up, taken times lie flat, the chosen time
  is the tall yellow one. The post in the middle works like a sundial: its shadow points at
  the chosen time, or at the current time before one is chosen. Pegs can be clicked.
- The dial is an extra view, not the only control. The normal time buttons below it do the
  same job and are what keyboard and screen reader users get; the dial is hidden from screen
  readers.
- Light and dark theme. It follows the device setting first; the choice is then remembered.
- Works from phone to desktop. On phones the navigation becomes a tab bar at the bottom.
- Usable with a keyboard and a screen reader: real buttons and labels, visible focus rings,
  errors announced, and no animation for people who ask their device for reduced motion.

**Rules the server enforces**

- A slot can have only one active appointment (a database unique index, see
  [Decisions](#decisions-and-trade-offs)).
- Bookings must be on the slot grid, inside opening hours, not on a holiday, not in the past and
  inside the 14-day window.
- Cancelling frees the slot for someone else.
- Completed and cancelled appointments are final.

## Technologies

| Part       | Technology                                                         |
| ---------- | ------------------------------------------------------------------ |
| Frontend   | React 19, TypeScript, React Router, Vite, plain CSS                |
| Design     | three.js (3D dial), CSS variables, `lucide-react` icons, Archivo   |
| Backend    | Node.js 22, Express 5, TypeScript                                  |
| Database   | MongoDB with Mongoose                                              |
| Validation | Zod (server), small hand-written checks (browser)                  |
| Auth       | JSON Web Token (`jsonwebtoken`), passwords hashed with `bcryptjs`  |
| Tests      | Vitest, Supertest, React Testing Library                           |
| Tooling    | npm workspaces, Prettier, Docker Compose (MongoDB), GitHub Actions |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages and components]
    API[api/ - fetch wrapper]
    UI --> API
  end

  subgraph Server[Express server]
    R[routes] --> C[controllers]
    C --> V[Zod schemas]
    C --> S[services]
    S --> P[slots.ts and time.ts - pure rules]
    S --> M[Mongoose models]
    EH[error handler]
  end

  API -- "JSON over HTTP (/api)" --> R
  M --> DB[(MongoDB)]
```

**How one request flows** (booking a slot):

1. `BookingPage` calls `createBooking()` in `client/src/api/publicApi.ts`.
2. Express matches `POST /api/appointments` in `routes/publicRoutes.ts`.
3. `publicController.createAppointment` checks the body with a Zod schema.
4. `appointmentService.bookAppointment` builds the real slot list for that day
   (`slots.ts`), checks the requested time is one of them, and inserts the appointment.
5. If another request took the slot first, MongoDB's unique index rejects the insert and the
   service answers `409 SLOT_TAKEN`.
6. Any error, anywhere, ends in `middleware/errorHandler.ts`, which sends one JSON shape.

**Folder structure**

```
slotkeeper/
├── docker-compose.yml          MongoDB for local development
├── server/
│   ├── src/
│   │   ├── index.ts            starts the server
│   │   ├── app.ts              builds the Express app (also used by the tests)
│   │   ├── constants.ts        fixed values (time zone, booking window, statuses)
│   │   ├── config/             environment variables, database connection
│   │   ├── models/             Mongoose schemas: Appointment, Settings, Admin
│   │   ├── schemas/            Zod schemas for request validation
│   │   ├── routes/             URL -> controller
│   │   ├── controllers/        read request, call service, send response
│   │   ├── services/           the rules: slots, time, appointments, settings, auth
│   │   ├── middleware/         login check, error handler
│   │   ├── utils/              AppError, booking code, response shaping
│   │   └── scripts/seed.ts     creates the owner account and sample data
│   └── tests/                  unit tests and API tests
└── client/
    └── src/
        ├── api/                fetch wrapper, typed API calls
        ├── auth/               login state, route guard
        ├── components/         DatePicker, SlotGrid, BookingForm, DayDial, ...
        ├── hooks/              small React hooks (current time in IST)
        ├── pages/              Booking, My booking, Owner login, Dashboard, Settings
        ├── styles/             design tokens and one CSS file per area
        ├── three/              the 3D dial: dialMath.ts (pure maths), dayDial.ts (scene)
        └── utils/              date formatting, form validation, slots -> dial pegs
```

**Data model**

| Collection     | Fields                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `appointments` | `startTime`, `endTime` (UTC), `customerName`, `customerPhone`, `note`, `status`, `bookingCode` |
| `settings`     | one document: `businessName`, `slotMinutes`, `weeklyHours[7]`, `holidays[]`                    |
| `admins`       | `email`, `passwordHash`                                                                        |

Indexes on `appointments`: unique `bookingCode`, and unique `startTime` for appointments whose
status is `booked` or `completed` (a partial index).

## Setup and installation

**You need:** Node.js 22 or newer (developed on 22.12), npm 10, and MongoDB 6 or newer -
either through Docker, or one already installed on your machine.

```bash
# 1. Get the code and install everything (server + client) in one go
git clone https://github.com/PRIYANSHI-eng/slotkeeper.git
cd slotkeeper
npm install

# 2. Start MongoDB (skip this if MongoDB already runs on port 27017)
docker compose up -d

# 3. Create the server's environment file
cp server/.env.example server/.env        # PowerShell: Copy-Item server/.env.example server/.env
```

Open `server/.env` and set:

- `JWT_SECRET` - any random text of 32 characters or more,
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` - the owner login you want (password: 8+ characters).

```bash
# 4. Create the owner account, default settings and a few sample appointments
npm run seed:demo          # or "npm run seed" for no sample appointments
```

The `.env` file is ignored by Git. No secrets are stored in this repository.

## Running the application

```bash
npm run dev
```

This starts both parts:

| What        | Address                          |
| ----------- | -------------------------------- |
| Booking app | http://localhost:5173            |
| API         | http://localhost:4000/api/health |

- Customers use http://localhost:5173.
- The owner logs in at http://localhost:5173/admin/login with the email and password from
  `server/.env`.

Other commands (run from the project root):

| Command               | What it does                                     |
| --------------------- | ------------------------------------------------ |
| `npm test`            | runs all server and client tests                 |
| `npm run typecheck`   | checks TypeScript types in both projects         |
| `npm run build`       | builds the server (`server/dist`) and the client |
| `npm run format`      | formats the code with Prettier                   |
| `docker compose down` | stops MongoDB (data is kept)                     |

### Hosted demo (one server for everything)

The live demo is at https://slotkeeper-jjuw.onrender.com. There the API also serves the
built React app, so the whole application runs as one web service at one address, with a
MongoDB Atlas free cluster as the database:

- `npm run build` builds the server into `server/dist` and the website into `client/dist`.
- With `SERVE_CLIENT=true` the Express app sends the files in `client/dist`, and answers any
  page address (for example `/manage`) with `index.html` so React Router can show the page.
  Addresses under `/api` are not affected.
- [`render.yaml`](render.yaml) holds the settings for [Render](https://render.com)'s free
  plan: the build command, the start command (it creates the owner account and sample data
  if the database is empty, then starts the server) and the names of the environment
  variables. The database address and the owner login are typed in on the host and are not
  stored in this repository.

In development nothing changes: Vite serves the website on port 5173 and passes `/api` calls
to the API on port 4000.

## API reference

All responses are JSON. Errors always look like this:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some of the information sent is not valid.",
    "details": [{ "field": "customerPhone", "message": "Enter a valid 10-digit mobile number." }]
  }
}
```

| Method  | Path                          | Login | Purpose                                 | Main errors                                    |
| ------- | ----------------------------- | ----- | --------------------------------------- | ---------------------------------------------- |
| `GET`   | `/api/health`                 | no    | server is up                            |                                                |
| `GET`   | `/api/business`               | no    | business name and the 14 bookable dates |                                                |
| `GET`   | `/api/slots?date=YYYY-MM-DD`  | no    | slots of a day with `available`         | 400 bad date, 400 outside window               |
| `POST`  | `/api/appointments`           | no    | book a slot                             | 400 invalid input or slot, **409 slot taken**  |
| `POST`  | `/api/appointments/lookup`    | no    | find a booking by code + phone          | 404 no match                                   |
| `POST`  | `/api/appointments/cancel`    | no    | cancel a booking by code + phone        | 404, 409 already cancelled / already started   |
| `POST`  | `/api/auth/login`             | no    | owner login, returns a token            | 401 wrong email or password                    |
| `GET`   | `/api/admin/appointments`     | yes   | list (`?date=`, `?status=`)             | 401                                            |
| `PATCH` | `/api/admin/appointments/:id` | yes   | set `completed` or `cancelled`          | 400, 404, 409 invalid change / not started yet |
| `GET`   | `/api/admin/settings`         | yes   | read settings                           | 401                                            |
| `PUT`   | `/api/admin/settings`         | yes   | replace settings                        | 400 with one message per wrong field           |

Owner routes need the header `Authorization: Bearer <token>`.

## Testing

```bash
npm test
```

The API tests need MongoDB running. They use their own database, `slotkeeper_test`, which is
emptied before every test; the development database is never touched (the test helper refuses
to run on a database whose name does not end in `_test`).

**166 automated tests: 75 server, 91 client.**

| File                                          | Kind      | What it checks                                                                                                                      |
| --------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `server/tests/time.test.ts`                   | unit      | IST <-> UTC conversion, date and time validation                                                                                    |
| `server/tests/slots.test.ts`                  | unit      | slot generation, closed days, holidays, overlaps, past slots, booking window                                                        |
| `server/tests/booking.api.test.ts`            | API + DB  | slots, booking, validation, **5 simultaneous bookings -> exactly 1 succeeds**, lookup, cancel, slot freed again                     |
| `server/tests/admin.api.test.ts`              | API + DB  | login, token required, list and filters, status rules, settings validation                                                          |
| `server/tests/serveClient.test.ts`            | API       | hosted demo: the API also sends the built website, page addresses get `index.html`, unknown `/api` addresses still get the JSON 404 |
| `client/src/utils/*.test.ts`                  | unit      | form validation, date formatting in IST, dashboard search and grouping by day, calendar link, saved details                         |
| `client/src/three/dialMath.test.ts`           | unit      | where a time sits on the clock face, 12- or 24-hour face, peg size, smoothing, shortest turn                                        |
| `client/src/components/*.test.tsx`            | component | `SlotGrid`, `BookingForm` and `ConfirmationCard` behave correctly when used like a person would                                     |
| `client/src/pages/ManageBookingPage.test.tsx` | page      | "My booking": errors for an empty form, a found booking is shown, the not-found message (first draft written by Code0, see below)   |

**Browser testing.** Every workflow was also walked through in a real browser (headless
Chrome driven by a script) against the running app, 45 checks in total: the 3D dial (it is
drawn, hovering a peg names its time, clicking a peg chooses that time), booking, the
confirmation card (one card, opened, focus on its heading), form validation, the "slot just taken" case with two competing bookings, the calendar link (it must
not contain personal details), lookup and cancel with the confirmation dialog, owner login and
logout, the dashboard (the tab counts and the stage must agree with the list, one "now"
marker, pointing at a visit shows it on the stage), the settings preview (it must follow the
form before saving), dashboard actions, search and filters, dark theme, settings validation and saving, the
not-found page, and the phone layout with its bottom tab bar. The screenshots below come from
that run, which used its own throwaway database with sample data only. The script is not part
of this repository.

**Does the concurrency test really prove anything?** I checked by temporarily removing the
unique index and running it again: 3 of the 5 simultaneous requests then succeeded for the same
slot and the test failed. With the index back, exactly 1 succeeds. So the test fails when the
protection is missing, which is what a useful test should do.

**Not tested automatically:** the 3D scene itself (`client/src/three/dayDial.ts`) has no
automated test, because the test environment has no WebGL; only its maths is unit-tested, and
the scene was checked in Chrome only (not Firefox, Safari or a real phone). The page components `BookingPage`, `DashboardPage` and
`SettingsPage`, the cancel step on "My booking", the confirmation dialog and the theme switch
have no automated tests in this repository; they were checked in the browser only. Screen readers were not tested by hand. The GitHub
Actions workflow in `.github/workflows/ci.yml` runs the format check, type check, tests and
build on every pull request.

## Screenshots

| Booking confirmed                                               | Slot taken by someone else                                  |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| ![Booking confirmed](docs/screenshots/02-booking-confirmed.png) | ![Slot just taken](docs/screenshots/03-slot-just-taken.png) |

| My booking (view / cancel)                        | Owner dashboard                                             |
| ------------------------------------------------- | ----------------------------------------------------------- |
| ![My booking](docs/screenshots/04-my-booking.png) | ![Owner dashboard](docs/screenshots/05-owner-dashboard.png) |

| Settings                                      | Settings validation                                                 |
| --------------------------------------------- | ------------------------------------------------------------------- |
| ![Settings](docs/screenshots/07-settings.png) | ![Settings validation](docs/screenshots/06-settings-validation.png) |

| Owner login                                         | Dark theme: dashboard                                     |
| --------------------------------------------------- | --------------------------------------------------------- |
| ![Owner login](docs/screenshots/09-owner-login.png) | ![Dark dashboard](docs/screenshots/10-dark-dashboard.png) |

![Dark theme: booking page](docs/screenshots/11-dark-booking.png)

<img src="docs/screenshots/08-mobile.png" alt="Phone layout: booking" width="300" /> <img src="docs/screenshots/12-mobile-confirmed.png" alt="Phone layout: booking confirmed" width="300" />

## Validation and error handling

- **Two layers of validation.** The browser checks forms for instant feedback. The server
  checks everything again with Zod, because a request can be sent without the page.
- **One error handler.** Controllers contain no `try/catch`; Express 5 forwards errors from
  async handlers to `errorHandler.ts`, which maps them to a status code and one JSON shape:
  Zod error -> 400 with per-field details, `AppError` -> its own status, bad JSON -> 400,
  anything else -> 500 with a generic message (details go to the server log only).
- **Environment check at start-up.** `config/env.ts` stops the server with a clear message if
  a variable is missing, instead of failing later during a request.
- **Frontend.** Every API failure becomes an `ApiError`; pages show its message, show field
  errors next to the fields, reload slots after a conflict, and send the owner back to the
  login page when the token has expired. If the server cannot be reached, the page says so.

## Bugs found and fixed

1. **`ECONNREFUSED ::1:27017`.** With `mongodb://localhost:27017`, Node resolved `localhost`
   to the IPv6 address `::1`, but MongoDB was listening on IPv4 only. Fix: use `127.0.0.1` in
   the connection string (`.env.example`, tests, Vite proxy).
2. **Today offered with nothing to book.** Late in the evening the booking page pre-selected
   today and then showed "no free slots". Root cause: a date counted as open if the weekday
   was open, without checking the clock. Fix: `getBookableDates` now marks a date open only if
   it still has a slot that has not started; a unit test covers it.
3. **Completing a future appointment.** The owner could mark tomorrow's appointment
   "completed". Fix: a server rule (409 `NOT_STARTED_YET`) plus hiding the button; tests cover
   both the allowed and the refused case.
4. **Type error hidden in a test file.** A test helper passed `status` as a plain `string`.
   The tests passed, but `tsc` failed. Fix: typed it as `AppointmentStatus`, and type-checking
   now covers the `tests/` folder too.

5. **Phone tab bar stuck to the header.** On phones the navigation should sit at the bottom
   of the screen (`position: fixed`), but it appeared at the top. Root cause: the header had
   `backdrop-filter` (the blur), and an element with `backdrop-filter` becomes the reference
   box for fixed elements inside it. Fix: no blur on the header at phone widths. The browser
   run now checks that the bar really is at the bottom.

## Decisions and trade-offs

- **Double booking is prevented by the database, not by an `if`.** "Check if the slot is free,
  then insert" has a gap: two requests can both pass the check before either inserts. A unique
  index on `startTime` makes MongoDB itself refuse the second insert. The index is _partial_
  (only `booked` and `completed`), so a cancelled appointment frees its slot.
- **Slot rules are pure functions.** `slots.ts` and `time.ts` take settings, existing
  appointments and the current time as arguments and never touch the database. That makes the
  most important logic easy to unit-test with fixed dates.
- **Times are stored in UTC and shown in IST.** Opening hours are written in business time and
  converted with a fixed +5:30 offset. India has no daylight saving time, so a fixed offset is
  correct and avoids a date library.
- **Validating a booking against the generated slot list.** One check ("is the requested time
  in today's real slot list and free?") covers opening hours, holidays, the grid, overlaps and
  past times, instead of five separate checks that could drift apart.
- **No customer accounts.** Booking code + mobile number is enough to manage one booking and
  keeps the flow short. Lookup gives the same 404 for a wrong code and a wrong phone number.
- **Tests use a real MongoDB, not an in-memory fake.** The protection is an index, so only a
  real database can test it. I first tried `mongodb-memory-server`, but on Windows it downloads
  an 880 MB binary, so the tests use a separate `slotkeeper_test` database instead.
- **Plain CSS and `fetch`.** The UI is small, so a CSS framework, a state library or a data
  fetching library would add more to explain than they save.
- **Design tokens as CSS variables.** Every colour, font, radius and shadow is a variable in
  `client/src/styles/tokens.css`. The dark theme is a second set of values for the same names,
  switched by one attribute on `<html>`, so no component contains theme logic.
- **One typeface, bundled.** Archivo is a variable font, so headings and big numbers use its
  wide cut and body text its normal cut from the same file. It ships with the app
  (`@fontsource-variable/archivo`), so no visitor data goes to a font server.
- **Plain three.js, loaded only when needed.** The dial is written with three.js directly (no
  React wrapper library), so every object in the scene is visible in one file. three.js is
  large, so it is loaded with a dynamic `import()` as its own file; the page and the booking
  buttons work before it arrives and still work if it never does.
- **Dial maths is separate from the 3D code.** `dialMath.ts` only does arithmetic (time ->
  angle -> position), so it can be unit-tested without a graphics card. `dayDial.ts` builds
  the scene from those numbers.
- **The dial draws only when something moves.** There is no permanent animation loop. A frame
  is requested when a peg is rising, the shadow is turning or the canvas changes size, and the
  loop stops when everything has reached its target. An idle page uses no GPU time.
- **Picking a peg without a raycaster.** Each peg's position is projected to screen pixels and
  the nearest one within 30 px of the mouse wins. That is a few lines of arithmetic and gives
  small pegs a comfortable click area.
- **Dashboard search and status filter run in the browser.** The list is loaded once per view,
  so the totals at the top always describe the whole view and typing in the search box needs
  no request. The cost: it only works because the list is capped (see limitations).
- **The confirmation is one card that opens.** After booking, the two-column page is replaced
  by a single card. Its lower part opens with a CSS animation of a grid row from `0fr` to
  `1fr` (plain `height: auto` cannot be animated). The open state is the default and the
  animation only describes where it starts, so if animations are off the card is simply open.
  Keyboard focus moves to the card's heading, so a screen reader announces the result.
- **The owner's dial is the same component with different data.** For customers a standing
  peg is a free time; for the owner it is a visit. Only the small mapping function differs
  (`toDialSlots` and `toScheduleDialSlots` in `utils/dial.ts`), so the 3D code is not copied.
  The peg positions come from the public slots endpoint, the visits from the owner's list.
- **Motion has a job, and it is plain CSS.** No animation library. When an owner page opens,
  the words on the stage arrive, then the pegs, then the cards one after another (each card
  gets its place in the list as a CSS variable, which sets its delay). After that, things
  only move to answer an action: the white pill slides to the chosen status tab, the dial's
  shadow turns to the visit being pointed at, a status badge pops when it changes, the hours
  bars glide when a time changes. Only `transform` and `opacity` are animated, which the
  browser can do without laying the page out again. One thing moves by itself: the "now"
  dot. All of it stops for people who ask their system for reduced motion.
- **The settings preview is worked out in the browser.** `toPreviewDialSlots` uses the same
  rule as the slot count (`countSlots`), so the stage, the count beside each day and the
  server agree. Nothing is saved or loaded for the preview.
- **Out-of-date answers are ignored.** If a customer clicks two dates quickly, the slots of
  the first date can arrive last. The booking page remembers which date it asked for most
  recently and drops any other answer.
- **Remembering customer details is opt-in and local.** Name and number are stored in the
  browser's `localStorage` only when the box is ticked, and removed when it is not.

## Known limitations

- One business and one fixed time zone (IST) per installation.
- One appointment per slot (one staff member). No services with different lengths, no breaks
  inside a day (for example lunch).
- If the owner changes the slot length, existing bookings keep their old times. New slots that
  overlap them are blocked, but the grid for that day can look uneven.
- No email or SMS: the customer must save the booking code shown on screen.
- The calendar link is for Google Calendar only (no `.ics` file for other calendars).
- "Remember my details" keeps the name and number unencrypted in that browser.
- No rate limiting on login or booking, and no limit on bookings per phone number.
- The live demo is on a free host: it sleeps after about 15 minutes without visitors and
  takes about a minute to wake up. It is one shared database, so visitors see each other's
  test bookings.
- The owner's token is kept in `localStorage` (simple, but readable by any script on the page)
  and cannot be revoked before it expires (8 hours).
- The dashboard list is capped at 200 appointments and has no pagination; search and the
  status filter only look at what was loaded.
- The owner account is created by the seed script; there is no "change password" screen.
- The 3D dial needs WebGL. Without it the stage shows only the text; booking still works
  through the buttons. This fallback path was not tested on a device without WebGL.
- three.js adds a separate JavaScript file of about 540 kB (135 kB gzipped), loaded after the
  page. The rest of the app is about 306 kB (96 kB gzipped).
- On touch screens the pegs are small; the dial was not tested on a real phone, only in a
  phone-sized browser window.

## What I would improve next

1. Rate limiting and security headers (`express-rate-limit`, `helmet`).
2. Confirmation and reminder messages by email or SMS.
3. Several staff members or services, each with its own calendar.
4. Tests for the remaining page components and an automated browser test in CI.
5. Token in an `httpOnly` cookie with refresh, and a change-password screen.
6. A paid or always-on host for the demo, so the first visit does not have to wait.

## AI development experience (Code0)

I used the Code0 (CodeZero) extension, v2.3.2, inside VS Code on this repository. I used it
for three activities: understanding the codebase, tracing the most important rule of the
application, and writing a test for a page that had none. For each one I compared what Code0
gave me with the real code before accepting it. My notes from the day are in
[docs/code0-log.md](docs/code0-log.md).

### How I used Code0

- **Setup:** installed the extension, signed in to Frigga, added this repository in the
  CodeZero Files view and let it index the code on my laptop.
- **Chat:** I asked my questions in the CodeZero chat, running on a free OpenRouter model.
- **Why it helped:** the chat answers from an index of the whole repository, not only from
  the file that is open. Its answers came with real file names, function names and line
  numbers, so I could open the exact place and check each statement quickly.

### Specific tasks where I used Code0

| #   | Task                                           | How Code0 helped                                                                                                                                                                                                                              | What I verified myself                                                                                                                                                                                                                                                                                                          | Outcome                                                                                     |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | Understand how the server is organised         | In one answer it mapped the layers correctly: routes only map URLs, controllers validate with Zod and call services, services hold the rules and use the models, and one error handler shapes every error                                     | Opened `app.ts`, `requireAdmin.ts`, `publicApi.ts` and `client/package.json` and compared. The structure was right. Four small details needed correcting: the public routes are mounted at `/api`, the admin id is kept on `res.locals`, a booking request sends no token, and the client has its own validation instead of Zod | A checked overview of the server that I can explain layer by layer                          |
| 2   | Trace how a double booking is stopped          | Traced the request file by file with correct line numbers. It explained that the availability check is only a first guard and that the unique index is the real guarantee, and it found the test that proves this without being told about it | Ran that test myself (`npm test -w server -- booking.api -t "simultaneous"`): it passed. Read `bookAppointment` to confirm the trace. One point I made precise: the three-attempt loop is only for a clash of booking codes; a taken slot is refused at once                                                                    | I can explain the main rule of the application and show the test for it                     |
| 3   | Write a missing test for the "My booking" page | Wrote the first draft of `ManageBookingPage.test.tsx`: the three cases I asked for, the right mock, and the exact validation messages from the app                                                                                            | Ran the draft and reviewed it line by line. It needed fixes before it passed: two missing imports, the router setup, the shape of the sample booking, and the app's own `ApiError` for the not-found case. Then I checked that the test can fail: with the error message removed from the page, the not-found test fails        | New test file with 3 passing tests. 162 tests in total (was 159). One less known limitation |

**What I learned from these tasks.** Code0 is fastest at the part that is slow by hand:
finding where things are and how they connect. My job was to check the details and to run
what it wrote. In task 3 the draft gave me the structure in seconds, and running it showed
me what to correct. The details of each check are in the log.

### When Code0 came into the project

Sign-in from VS Code returned a rate-limit error (`Token exchange failed (429)`) on 12
December and worked on 13 December. By then the application was already written, with Claude
Code as the coding agent (it is one of the agents Code0 is designed to drive). That is why
the activities above are about understanding, verifying and extending the code, not about
writing it from the first line. Claude Code also helped me review and fix the draft test in
task 3. The decisions were mine: the problem to solve, TypeScript on both sides, a plan before
code, small commits, tests for the main workflows, and the feedback on each design after
using the running app.

With Code0 available from the first day, I would have started with its Plans and Tasks to
break the work into phases, and used the Code Graph before each change.

### Feedback on Code0

**What I liked**

- Installing took one command, and indexing ran on my own laptop.
- Answers about my codebase were fast and pointed to real files and line numbers.
- The double-booking trace (task 2) was the best result: it understood why the availability
  check alone is not enough, and it found the right test on its own.
- I could choose a free model, so trying it cost nothing.

**Suggestions**

- When sign-in is rate-limited, say how long to wait before the next try.
- After sign-in, guide a new user to choose a chat provider. My first chat message was
  answered with `Not logged in · Please run /login`, and it took a while to see that I had to
  switch the provider.
- Run a generated test once before reporting it as written, so the first draft arrives
  already passing.

**Not tried yet:** the Code Graph view, Plans and Tasks, and the specialist agents (PR
Reviewer, Test Writer and the others). I used Code0 for about an hour, so this feedback
covers the chat only.
