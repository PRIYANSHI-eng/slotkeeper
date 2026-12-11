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
- See every slot of a day; taken and past slots are shown but disabled.
- Book with name and mobile number, and get an 8-character booking code.
- Find a booking again with booking code + mobile number, and cancel it.
- Clear messages when something is wrong, including "that slot was just taken".

**For the owner (login required)**

- Dashboard of appointments: everything upcoming, or one date; filter by status.
- Mark an appointment completed (only after it has started) or cancel it.
- Settings: business name, slot length, opening hours for each weekday, holidays.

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
        ├── components/         DatePicker, SlotGrid, BookingForm, ...
        ├── pages/              Booking, My booking, Owner login, Dashboard, Settings
        └── utils/              date formatting, form validation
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

**94 automated tests: 71 server, 23 client.**

| File                               | Kind      | What it checks                                                                                                  |
| ---------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| `server/tests/time.test.ts`        | unit      | IST <-> UTC conversion, date and time validation                                                                |
| `server/tests/slots.test.ts`       | unit      | slot generation, closed days, holidays, overlaps, past slots, booking window                                    |
| `server/tests/booking.api.test.ts` | API + DB  | slots, booking, validation, **5 simultaneous bookings -> exactly 1 succeeds**, lookup, cancel, slot freed again |
| `server/tests/admin.api.test.ts`   | API + DB  | login, token required, list and filters, status rules, settings validation                                      |
| `client/src/utils/*.test.ts`       | unit      | form validation, date formatting in IST                                                                         |
| `client/src/components/*.test.tsx` | component | `SlotGrid` and `BookingForm` behave correctly when used like a person would                                     |

**Manual / browser testing.** I also walked through every workflow in a real browser against
the running app (25 checks): booking, form validation, the "slot just taken" case with two
competing bookings, lookup and cancel, owner login and logout, dashboard actions and filters,
settings validation and saving, the not-found page, and the mobile layout. The screenshots
below come from that run.

**Does the concurrency test really prove anything?** I checked by temporarily removing the
unique index and running it again: 3 of the 5 simultaneous requests then succeeded for the same
slot and the test failed. With the index back, exactly 1 succeeds. So the test fails when the
protection is missing, which is what a useful test should do.

**Not tested automatically:** the page components (`BookingPage`, `DashboardPage`,
`SettingsPage`) have no automated tests; they were checked in the browser only. The GitHub
Actions workflow in `.github/workflows/ci.yml` has not run yet at the time of writing.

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

<img src="docs/screenshots/08-mobile.png" alt="Mobile layout" width="320" />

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

## Known limitations

- One business and one fixed time zone (IST) per installation.
- One appointment per slot (one staff member). No services with different lengths, no breaks
  inside a day (for example lunch).
- If the owner changes the slot length, existing bookings keep their old times. New slots that
  overlap them are blocked, but the grid for that day can look uneven.
- No email or SMS: the customer must save the booking code shown on screen.
- No rate limiting on login or booking, and no limit on bookings per phone number.
- The owner's token is kept in `localStorage` (simple, but readable by any script on the page)
  and cannot be revoked before it expires (8 hours).
- The dashboard list is capped at 200 appointments and has no pagination.
- The owner account is created by the seed script; there is no "change password" screen.

## What I would improve next

1. Rate limiting and security headers (`express-rate-limit`, `helmet`).
2. Confirmation and reminder messages by email or SMS.
3. Several staff members or services, each with its own calendar.
4. Tests for the page components and an automated browser test in CI.
5. Token in an `httpOnly` cookie with refresh, and a change-password screen.
6. Deploy a live demo (API + MongoDB Atlas + static frontend).

## AI development experience (Code0)

<!--
  TODO before submitting: write this section yourself, from what you really did.
  Keep notes in docs/code0-log.md while you work, then summarise them here.
  Only describe activities that actually happened.
-->

_To be completed - see [docs/code0-log.md](docs/code0-log.md)._

**Tools used:** _TODO: Code0 VS Code extension (agent: ...), and any other AI tool used._

**How I used Code0 overall:** _TODO (2-4 sentences)._

**Specific tasks where I used Code0:**

| #   | Task   | How Code0 helped | What I verified myself | Outcome |
| --- | ------ | ---------------- | ---------------------- | ------- |
| 1   | _TODO_ |                  |                        |         |
| 2   | _TODO_ |                  |                        |         |
| 3   | _TODO_ |                  |                        |         |

**Honest feedback on Code0:** _TODO: what worked well, what did not._
