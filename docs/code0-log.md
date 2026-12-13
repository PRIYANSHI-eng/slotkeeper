# Code0 development log

Notes on the development activities where I used the Code0 (CodeZero) VS Code extension,
written on the day I did them. All times are India Standard Time.

The application was already built and tested before Code0 worked for me (see "Getting Code0
to work" below), so these activities are about understanding and checking the code, and adding
to it, not about building it from the start.

## Getting Code0 to work

**12 December 2026**

1. **Install (about 3:50 PM).** Ran `code --install-extension frigga.code0`. Result:
   `Extension 'frigga.code0' v2.3.2 was successfully installed.`
2. **Create an account (about 4 PM).** My email had no Frigga account, so I created one and
   confirmed it with the six-digit code. The login in the browser succeeded.
3. **Sign-in from VS Code failed.** First an error about the sign-in token, then, on every
   retry until about 10 PM: `CodeZero sign-in failed: Token exchange failed (429).` (429 means
   "too many requests".)

Because of this I first pushed the repository with a note that Code0 could not be used.

**13 December 2026**

4. **Sign-in worked (about 5 PM).** I added this repository in the CodeZero Files view and
   waited for indexing.
5. **The chat did not answer at first.** It replied `Not logged in · Please run /login`,
   because the chat was set to the Claude Code agent, which is not installed and logged in on
   my laptop. I connected a free OpenRouter account (`CodeZero: Connect OpenRouter`) and
   switched the chat to it. After that the chat answered.

## Activity 1 - Understand how the server is organised

- **Task:** get an overview of the repository and of how routes, controllers, services and
  models connect on the server.
- **What I asked Code0 (chat):** "Explain how this repository is organised. How do the routes,
  controllers, services and models on the server connect?"
- **What Code0 produced:** a correct overall picture. `index.ts` connects to MongoDB and starts
  the app built in `app.ts`; each router only maps a URL to a controller; controllers validate
  with Zod and call a service; services hold the rules and use the Mongoose models; the
  `Appointment` model has a unique partial index on `startTime`; `errorHandler` turns every
  error into `{ error: { code, message } }`. It also walked through a booking request and
  named the right functions (`createBooking`, `createAppointment`, `createAppointmentSchema`,
  `bookAppointment`) and the 409 `SLOT_TAKEN` answer.
- **What I verified myself:** the answer was compared with the code (Claude Code helped me
  find where to look), and I opened each file to see it for myself. Four details were wrong:

  | Code0 said                                                      | What the code says                                                                                  |
  | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
  | Public routes are mounted at `/api/public`                      | `app.use('/api', publicRoutes)` in `server/src/app.ts`. There is no `/api/public`                   |
  | `requireAdmin` puts the admin id on `req.locals`                | It is `res.locals.adminId` in `server/src/middleware/requireAdmin.ts`                               |
  | The booking request sends a token in the `Authorization` header | `createBooking` in `client/src/api/publicApi.ts` passes no token. Customers book without logging in |
  | The React forms use the same Zod schemas as the server          | `client/package.json` has no `zod`. The client has its own validation functions                     |

  It also left out `notFoundHandler`, which `app.ts` registers just before `errorHandler`.

- **Outcome:** no code change. The structure in the README matched the code. What I took from
  it: Code0 gives a fast and mostly right map of a project, but small details (a path, `req`
  or `res`, whether a token is sent) have to be checked in the file.

## Activity 2 - Trace how a double booking is stopped

- **Task:** understand, file by file, what happens when two customers book the same slot at
  the same moment. This is the main rule of the application, so I wanted to be able to
  explain it.
- **What I asked Code0 (chat):** "Trace what happens when two customers try to book the same
  time slot at the same moment. Which files and functions are involved, and what stops the
  double booking?"
- **What Code0 produced:** a six-step trace with file names and line numbers:
  `publicApi.ts` -> `publicRoutes.ts` -> `createAppointment` in `publicController.ts` (Zod
  check, no `try/catch`) -> `bookAppointment` in `appointmentService.ts` (builds the slot list,
  checks `slot.available`, then `Appointment.create`) -> the partial unique index
  `unique_active_start_time` in `Appointment.ts` -> `errorHandler` answering 409 `SLOT_TAKEN`,
  after which `BookingPage` reloads the slots. It explained that the `slot.available` check is
  only a first guard, because two requests can both pass it, and that the index is the real
  guarantee. It also pointed to the test that proves it.
- **What I verified myself:**
  - I ran the test it named: `npm test -w server -- booking.api -t "simultaneous"`. Result:
    "lets only one of several simultaneous requests win the same slot" passed (1 passed, 21
    skipped).
  - I opened `server/src/services/appointmentService.ts` and read `bookAppointment`. The line
    numbers Code0 gave were right. One sentence was unclear: it said the insert runs "inside a
    for loop (up to 3 attempts)". Reading the code, a taken slot is **not** tried again: a
    duplicate `startTime` throws `SLOT_TAKEN` at once. The loop only repeats when the random
    booking code clashes with an existing one (`MAX_CODE_ATTEMPTS = 3`).
  - It repeated one mistake from Activity 1: it says the booking request carries
    `Authorization: Bearer token`. `createBooking` sends no token.
- **Outcome:** no code change. The trace matched the code, and I can now explain the double
  booking rule and show the test for it.

## Activity 3 - Write a missing test for the "My booking" page

- **Task:** `ManageBookingPage` (find a booking by code and phone) had no automated test.
- **What I asked Code0 (chat):** "Write a Vitest + React Testing Library test file for
  client/src/pages/ManageBookingPage.tsx. Mock ../api/publicApi. Cover three cases: validation
  errors when the form is submitted empty, a successful lookup that shows the booking, and the
  "not found" (404) message. Follow the style of the existing test files in client/src. Do not
  change any other file and do not commit."
- **What Code0 produced:** a new file, `client/src/pages/ManageBookingPage.test.tsx`, with the
  three cases and the correct validation messages. It reported: "The test file ... has been
  written, mocking the public API and covering the three requested scenarios."
- **What was verified:** I passed that message on as "done" without running the file. Claude
  Code then ran it with me: it failed before any test started (`ReferenceError: beforeEach is
not defined`), and the type check reported more errors. Six problems were found and fixed by
  Claude Code:
  1. `beforeEach` and `lookupBooking` were used but not imported.
  2. The page was mounted on the route `/manage`, but the test router started at `/`.
  3. The sample booking used `_id`, `updatedAt` and `Date` objects, not the app's
     `Appointment` type.
  4. The not-found case rejected with an axios-style object. The app uses its own `ApiError`,
     so the page would have shown "Something went wrong".
  5. It expected the phone number on the ticket, which the ticket does not show.
  6. Two checks looked for "Your appointment", a text that is never on the page, so they could
     never fail.

  After the fix: the 3 tests pass. To check that the test can fail, the error message was
  removed from the page on purpose: "shows the not-found message when no booking matches"
  failed, and passed again when the page was restored. Full run: 162 tests pass (71 server, 91
  client), format check and type check pass.

- **Outcome:** `client/src/pages/ManageBookingPage.test.tsx` added (3 tests). README test
  counts updated. What I learned: a message that a file "has been written" is not proof that
  it works. Run it first.

## Feedback on Code0

- **What worked well:** install in one command. Answers about this codebase were fast and
  mostly right, with real file names and line numbers. The double-booking trace was the best:
  it found the right test on its own.
- **What did not work well:** sign-in failed for a day with a 429 that gives no retry time.
  The first chat error (`Please run /login`) did not say which agent was missing. Small wrong
  details were repeated from one answer to the next. The generated test could not run.
- **What I would like to see:** a retry time in the sign-in error, a "choose a chat provider"
  step after sign-in, and generated tests that are run before they are reported as written.
- **Limits of this feedback:** about one hour of use, with a free OpenRouter model. I did not
  use the Code Graph view, Plans and Tasks, or the specialist agents.
