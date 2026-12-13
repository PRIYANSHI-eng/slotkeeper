# SlotKeeper

Appointment booking for a small business (a clinic, salon or tutor), built with the MERN stack
and TypeScript.

Customers pick a free time slot and book it without creating an account. The owner logs in to
see the day's appointments and to set opening hours, slot length and holidays.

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

**162 automated tests: 71 server, 91 client.**

| File                                          | Kind      | What it checks                                                                                                                    |
| --------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `server/tests/time.test.ts`                   | unit      | IST <-> UTC conversion, date and time validation                                                                                  |
| `server/tests/slots.test.ts`                  | unit      | slot generation, closed days, holidays, overlaps, past slots, booking window                                                      |
| `server/tests/booking.api.test.ts`            | API + DB  | slots, booking, validation, **5 simultaneous bookings -> exactly 1 succeeds**, lookup, cancel, slot freed again                   |
| `server/tests/admin.api.test.ts`              | API + DB  | login, token required, list and filters, status rules, settings validation                                                        |
| `client/src/utils/*.test.ts`                  | unit      | form validation, date formatting in IST, dashboard search and grouping by day, calendar link, saved details                       |
| `client/src/three/dialMath.test.ts`           | unit      | where a time sits on the clock face, 12- or 24-hour face, peg size, smoothing, shortest turn                                      |
| `client/src/components/*.test.tsx`            | component | `SlotGrid`, `BookingForm` and `ConfirmationCard` behave correctly when used like a person would                                   |
| `client/src/pages/ManageBookingPage.test.tsx` | page      | "My booking": errors for an empty form, a found booking is shown, the not-found message (first draft written by Code0, see below) |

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
6. Deploy a live demo (API + MongoDB Atlas + static frontend).

## AI development experience (Code0)

**Short version:** two AI tools were used, and I want to be exact about which did what.

- **The application was built with Claude Code** (Anthropic's coding agent), before Code0
  worked for me. For a full day, Code0 sign-in failed with a server error.
- **Code0 started working on the last day.** I then used it for three activities on the
  finished code: understanding the structure, tracing the double-booking rule, and writing a
  test for a page that had none. Each is described below with what I checked myself.

The day-by-day notes are in [docs/code0-log.md](docs/code0-log.md).

### Getting Code0 to work

| When (IST)                | What happened                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12 Dec, about 3:50 PM     | Installed CodeZero v2.3.2 with `code --install-extension frigga.code0`                                                                                            |
| 12 Dec, about 4 PM        | Created my Frigga account. The login in the browser succeeded, but VS Code stayed signed out                                                                      |
| 12 Dec, until about 10 PM | Every retry ended with `CodeZero sign-in failed: Token exchange failed (429).` (429 = "too many requests")                                                        |
| 13 Dec, about 5 PM        | Sign-in worked. I added the repository and waited for indexing                                                                                                    |
| 13 Dec, after that        | The chat answered `Not logged in · Please run /login`, because it was set to an agent that is not set up on my laptop. I switched it to a free OpenRouter account |

### Specific tasks where I used Code0

| #   | Task                                           | How Code0 helped                                                                                                                                                                                     | What I verified myself                                                                                                                                                                                                                                                | Outcome                                                                  |
| --- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1   | Understand how the server is organised         | Chat gave a correct map: routes only map URLs, controllers validate with Zod and call services, services use the models, one error handler                                                           | Opened `app.ts`, `requireAdmin.ts`, `publicApi.ts` and `client/package.json`. Four details were wrong: the public routes are at `/api` (not `/api/public`), the admin id is on `res.locals` (not `req`), booking sends no token, and the client does not use Zod      | No code change. I know which parts of an AI overview to double-check     |
| 2   | Trace how a double booking is stopped          | Chat traced the request file by file with correct line numbers, explained that the availability check is only a first guard and the unique index is the guarantee, and named the test that proves it | Ran that test myself (`npm test -w server -- booking.api -t "simultaneous"`): passed. Read `bookAppointment`: the "3 attempts" loop it mentioned is only for a clash of booking codes, a taken slot is refused at once. It again said a token is sent, which is wrong | No code change. I can explain the main rule of the app and show its test |
| 3   | Write a missing test for the "My booking" page | Wrote a first draft of `ManageBookingPage.test.tsx` with the three cases I asked for and the right validation messages                                                                               | The draft did not run. Six problems were found and fixed (listed below). After the fix: 3 tests pass, and removing the error message from the page on purpose makes the not-found test fail                                                                           | New test file, 162 tests in total (was 159)                              |

**What was wrong in the test Code0 wrote (task 3).** I asked for the test and said "task
done" when Code0 reported it was written. It was not done: the file failed before any test
ran. Claude Code reviewed it with me and fixed it. The problems:

1. `beforeEach` and `lookupBooking` were used but never imported.
2. The page was put on the route `/manage`, but the test router started at `/`, so the page
   would not have been drawn at all.
3. The sample booking had fields the app does not have (`_id`, `updatedAt`, `Date` objects)
   instead of the real `Appointment` type.
4. The "not found" case rejected with an object shaped like an axios error. This app has its
   own `ApiError`, so the page would have shown "Something went wrong" and the test would fail.
5. It expected the phone number to be shown on the ticket. The ticket does not show it.
6. Two checks looked for the text "Your appointment", which is never on the page, so they
   could not fail.

The lesson I take from this: "the file has been written" is not "the test passes". I should
have run it before believing it.

### Where Claude Code was used

Claude Code wrote the application and its tests from my decisions and feedback. I chose the
problem (appointment booking with no double bookings), the stack options (TypeScript on both
sides, a local MongoDB) and the rules: a plan before any code, small commits on a branch,
tests for the main workflows, and code simple enough for me to explain. I used the running
app in the browser, gave feedback, and decided what stayed. It also helped me check Code0's
answers against the code and fixed the test in task 3.

| #   | Task                              | How the AI agent helped                                                                                                | What I did and checked myself                                                                                                                          | Outcome                                                                                              |
| --- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 1   | Planning the application          | Proposed project ideas, the data model, the API list and the rule that stops two people booking the same time          | Chose appointment booking from the ideas, chose TypeScript and a local database, and approved the plan before any code was written                     | The structure described in this README                                                               |
| 2   | Booking page and the 3D day dial  | Built the booking flow, then redesigned it around a three.js dial when I asked for 3D                                  | Rejected the first design as too generic and asked for three.js. Made bookings by hand in the running app to see the dial, the times and the form work | The booking page in the screenshots                                                                  |
| 3   | Confirmation card                 | Rebuilt the confirmation from a side panel into one card that opens                                                    | Asked for the change after seeing the side panel, then made a booking and checked the card                                                             | The confirmation card in the screenshots                                                             |
| 4   | Owner dashboard and settings      | Rebuilt both pages twice: first as a banner and a plain list, then with the same stage as the booking page, and motion | Logged in as the owner, rejected the first version as not good enough, asked for animation, and approved the second version in the browser             | The dashboard and settings pages in the screenshots                                                  |
| 5   | Tests and the browser walkthrough | Wrote 159 of the 162 automated tests and a scripted run of every workflow in headless Chrome (45 checks), and ran them | Set the requirement that the main workflows must be tested and that I am told exactly what was and was not checked                                     | See [Testing](#testing); what is not covered is listed under [Known limitations](#known-limitations) |

### Honest feedback on Code0

- **What worked well:** install in one command. The chat's answers about this codebase were
  fast and mostly right, with real file names and line numbers. The trace of the double
  booking (task 2) was the best one: it found the right test without being told about it.
- **What did not work well:** sign-in from VS Code failed for a day, and the 429 message does
  not say how long to wait. The first chat error (`Please run /login`) did not say which agent
  was missing or how to switch. Small details in answers were wrong and were repeated in the
  next answer. The generated test looked complete but could not run.
- **What would help:** a retry time in the sign-in error, a clear "choose a chat provider"
  step after sign-in, and running a generated test before reporting it as written.
- **Limits of my feedback:** I used Code0 for about one hour, with a free OpenRouter model. I
  did not use the Code Graph view, Plans and Tasks, or the specialist agents, so I cannot
  judge them.
