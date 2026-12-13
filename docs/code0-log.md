# Code0 development log

The task asked me to use the Code0 (CodeZero) VS Code extension and to describe 3-5 activities
done with it. I could not sign in, so there are no Code0 activities. This file records what I
tried, so that it is clear the tool was attempted and why it was not used.

All times are India Standard Time, on 12 December 2026.

## What I tried

1. **Install (about 3:50 PM).** Ran `code --install-extension frigga.code0` in the project
   folder. Result: `Extension 'frigga.code0' v2.3.2 was successfully installed.`
2. **Create an account (about 4 PM).** Opened CodeZero from the VS Code side bar and entered
   my email. It answered that there was no account for that address, so I created one and
   confirmed it with the six-digit code. The login in the browser succeeded.
3. **Return to VS Code.** VS Code showed an error about the sign-in token and stayed signed
   out.
4. **Clean retry.** Closed all Frigga browser tabs, kept one VS Code window, ran
   `CodeZero: Sign Out`, then `CodeZero: Sign In` once, and signed in again in the single new
   tab. Result in VS Code: `CodeZero sign-in failed: Token exchange failed (429).`
5. **More retries until about 10 PM,** with waits in between. Same result every time: 429,
   which means "too many requests".

## Where it stopped

Sign-in never completed. Without it I could not add the repository to CodeZero, wait for
indexing, open the Code Graph or Feature Mapping, or use the chat. So nothing in this
repository was produced or checked with Code0.

## What I did instead

I used Claude Code directly as the AI coding agent. The README section
"AI development experience (Code0)" describes how, and which tasks.

## Feedback on Code0

- **What worked well:** install in one command; quick account creation in the browser.
- **What did not work well:** sign-in from VS Code; the 429 message does not say how long to
  wait.
- **What I would like to see:** a retry time in the error message, and a way to check inside
  VS Code whether the account is ready.
