# Full-Stack CRUD: Questions and Answers

## What does CRUD mean?

CRUD is **Create, Read, Update, Delete**. In this app those operations are
implemented by Express API endpoints and corresponding SQL statements:

| Operation | HTTP request | Database action |
| --- | --- | --- |
| Create | `POST /api/members` | `INSERT` |
| Read all | `GET /api/members` | `SELECT` |
| Read one | `GET /api/members/:id` | `SELECT ... WHERE id = ?` |
| Update | `PUT /api/members/:id` | `UPDATE` |
| Delete | `DELETE /api/members/:id` | `DELETE` |

## What is the frontend/backend/database responsibility?

- **Frontend:** captures user input, provides immediate validation, calls the
  API, displays records, and reports success/errors.
- **Backend:** accepts HTTP requests, validates untrusted data, hashes
  passwords, runs parameterized SQL, and shapes JSON responses.
- **Database:** persists records and enforces constraints such as required
  values and unique email addresses.

Frontend validation improves usability but is not a security boundary. The API
must validate every request because clients can bypass the page.

## How does form data reach the API?

The submit handler prevents default browser navigation, reads the named fields
using `FormData`, trims strings, converts the object to JSON, and uses `fetch`.
The JSON request body is parsed by Express `express.json()` and made available
as `req.body`.

```js
const data = Object.fromEntries(new FormData(form));
data.firstName = data.firstName.trim();
data.lastName = data.lastName.trim();
data.email = data.email.trim().toLowerCase();

await fetch("/api/members", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data)
});
```

The application uses a shared-origin page and API, so its normal requests do
not require cross-origin access. `cors` is configured to permit only the
development origins `localhost` and `127.0.0.1` on the application port.

## What validations run in the browser?

The markup declares required fields, email input type, and field lengths. The
JavaScript checks trimmed first and last names, browser email validity, and
password size. A new password needs at least 8 characters and cannot exceed
72 UTF-8 bytes. The UI marks invalid fields and skips the request when it
finds an error.

The edit form allows an empty password to mean "leave the current password
unchanged." A non-empty replacement password gets the same password checks.

## What validations run in the backend?

`validation.js` accepts only a plain object shape, requires non-empty trimmed
names and email, enforces name/email lengths, checks email format, enforces
the bcrypt password byte limits, and normalizes email to lowercase. It also
parses IDs as positive safe integers. SQL constraints independently protect
the stored data.

## Why validate in both places?

Browser validation can be disabled or bypassed by sending HTTP requests
directly. The backend is authoritative and must validate every value before
database use. The browser repeats simple checks so users receive faster,
field-specific feedback without a round trip.

## How are passwords protected?

The frontend sends a password over the local HTTP request body. The backend
hashes it with `bcryptjs` before storage. The database column is named
`password_hash`; list/detail queries do not select it, and API responses omit
it. The application does not implement login or password verification.

For real accounts, use HTTPS, authentication, authorization, rate limiting,
and a security review before deployment. This starter project does not include
those features.

## Why use prepared statements?

Queries use `pool.execute(sql, values)` with `?` placeholders. MySQL2 sends
the SQL and values separately, avoiding unsafe construction of SQL strings
from form input. For example:

```js
await pool.execute(
  "SELECT id, email FROM members WHERE id = ?",
  [memberId]
);
```

Never concatenate user-provided values into SQL.

## What do the HTTP methods mean here?

- `GET` retrieves data and does not change a record.
- `POST` creates a record and returns `201 Created`.
- `PUT` replaces the editable member fields for the given ID; blank password
  means the existing password remains unchanged.
- `DELETE` removes the record for the given ID.

The browser uses these methods with `fetch`, receives JSON, and refreshes the
directory after a successful mutation. No operation navigates to another
page.

## How are errors returned?

The API uses JSON envelopes. Success:

```json
{ "success": true, "data": {} }
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the highlighted fields.",
    "fields": { "email": "Enter a valid email address." }
  }
}
```

Common statuses include `400` for invalid input, `404` for unknown records,
`409` for duplicate email, and `500` for unexpected server/database errors.
The frontend parses the response and shows field errors or a status notice.

## What are the important conditions and loops?

Conditions guard required values, IDs, existing records, duplicate emails,
and whether the user supplied a replacement password. Invalid cases return
early so they cannot proceed to SQL.

The directory uses `filter()` to search names/email and a `for...of` loop to
create one DOM row per matching member. Field-error rendering iterates through
error entries. These loops let the UI handle any number of returned rows
without hardcoding each member.

## How do I start the app and where does it run?

Run `npm install`, configure `.env`, then run `npm start` from the project
folder. This executes `node server.js`. By default, the HTTP server binds to
`127.0.0.1` on port `3000`; browse to **http://localhost:3000**. MySQL normally
uses port `3306`. Change `PORT`, `HOST`, and database variables in `.env` for
local configuration.

Do not open the page as `file://.../index.html`; browsers do not treat a local
file as the same origin as the Node API.

## What is `package.json` used for?

It declares the app's dependencies, scripts, entry file, and minimum Node.js
version. `npm install` reads it to install Express, CORS, MySQL2, and the
supporting packages. `npm start` runs the server; `npm test` runs Node's
built-in test runner.

## Does this app have production authentication?

No. Anyone able to reach this local development server can call its member
API. Password hashing is not authentication. Before exposing member data,
add sign-in, authorization checks, HTTPS, secure secret management, logging,
backups, and deployment-specific protections.
