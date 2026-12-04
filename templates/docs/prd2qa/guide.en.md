# QA guide

## Links

| What | Address |
| --- | --- |
| QA board | https://app.example.com/prd2qa |
| Test web | https://test.example.com |

The test web talks to the test server, so nothing mixes with the live service.

## Accounts

- **QA board**: we send a "client reviewer" invite to the address you give us. Enter it and sign in with the 6-digit code sent by mail. There is no password.
- **Test accounts**: sent separately. This guide never holds passwords.

## How to post

1. Open the screen and press "New post" under "Discussion".
2. Choose a type: bug (something works wrongly), opinion (something you would change) or question.
3. For a bug, pick the device, fill in steps, expected and actual, and attach a picture or video.
4. Pick the screen elements and TCs it is about.

## Statuses

| Status | Meaning | Next |
| --- | --- | --- |
| New | Your post arrived | The team checks it |
| Triaged | Checked and assigned | The team fixes it |
| Fixing | Being fixed | Retest once deployed |
| Retest | Your turn to check | Pass or fail the retest |
| Closed | Done | Nothing |
