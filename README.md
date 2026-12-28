# Member Manager: Full-Stack CRUD

Member Manager is a single-page registration and directory app built with HTML,
CSS, browser JavaScript, Node.js, Express, and MySQL. The browser sends JSON
requests to the Node.js API; the API validates each request and uses MySQL to
persist member records. Create, read, update, and delete actions stay on the
same page.

## Documentation

- [Full-stack CRUD questions and answers](./fullstack-crud-faq.md)
- [Database schema, queries, and data operations](./database-guide.md)

## Requirements

- Node.js 18 or newer and npm
- MySQL 8.0.16 or newer (the schema uses enforced `CHECK` constraints)
- A MySQL account that can create/use the database and its table

## Setup and run

### 1. Create the database

In MySQL Workbench or another MySQL client, run the schema in the
[database guide](./database-guide.md). It creates a database named `crudtasks`
and the `members` table.

### 2. Configure MySQL and the HTTP server

Create a `.env` file in the project root. `.env` is ignored by Git; use your
own local MySQL password rather than committing credentials.

```dotenv
PORT=3000
HOST=127.0.0.1
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=replace-with-your-local-mysql-password
DB_NAME=crudtasks
DB_CONNECTION_LIMIT=10
```

These are the same defaults used by `server.js` and `db.js`; set values in
`.env` to override them. The MySQL server normally listens on port `3306`.

### 3. Install dependencies

In PowerShell or a terminal opened at the project folder:

```powershell
npm install
```

`npm install` reads `package.json` (and the lock file when present), resolves
the listed dependencies, and installs them in `node_modules`.

### 4. Start the backend and open the app

```powershell
npm start
```

This runs `node server.js`. The server checks its MySQL connection and then
listens on `127.0.0.1:3000` by default. Open **http://localhost:3000** in the
browser; do not double-click `index.html`. The Node server serves the HTML,
CSS, and JavaScript and handles the API requests. Keep the terminal process
running while using the app.

If you change `PORT` in `.env`, open `http://localhost:<PORT>` instead. `HOST`
defaults to `127.0.0.1`, which keeps the development server on the local
machine. This starter app has no authentication or authorization; do not
expose it to a network or use real member accounts without adding appropriate
security controls.

## How the application works

### 1. Capture form data in the browser

The registration form in `index.html` has named inputs for `firstName`,
`lastName`, `email`, and `password`. The submit handler in `public/app.js`
prevents a full-page form navigation, reads the values, trims names and email,
normalizes email to lowercase, and builds a JSON object:

```js
const data = Object.fromEntries(new FormData(form));
data.firstName = data.firstName.trim();
data.lastName = data.lastName.trim();
data.email = data.email.trim().toLowerCase();
```

For a new member the browser sends `POST /api/members`. When editing, the same
form sends `PUT /api/members/:id`. A blank password during an update means
"keep the existing password"; a non-empty replacement password is validated
and hashed by the backend.

### 2. Validate in the frontend

The HTML inputs declare `required`, `type="email"`, and maximum lengths. The
form uses `novalidate` so `public/app.js` can show field-level errors in the
app's own UI. Its `validateForm` function checks that trimmed names are
present, checks email validity using the browser's email input, and requires
a password of at least 8 characters and at most 72 UTF-8 bytes when creating
or replacing a password.

If validation fails, the handler marks the affected inputs, focuses the first
invalid input, and returns without making an API request. These browser checks
are for quick feedback only: clients can bypass them, so the backend repeats
the important checks.

### 3. Send an HTTP request to Express

The `request` helper in `public/app.js` uses `fetch`, sets JSON content type
when sending a body, and parses the JSON response. The page and API use the
same origin in normal use:

```text
Browser -- HTTP + JSON --> Express API -- SQL --> MySQL
Browser <-- HTTP + JSON -- Express API <-- rows -- MySQL
```

`server.js` registers each API route with an Express method:

```js
app.get("/api/members", memberHandlers.listMembers);
app.get("/api/members/:id", memberHandlers.getMember);
app.post("/api/members", memberHandlers.createMember);
app.put("/api/members/:id", memberHandlers.updateMember);
app.delete("/api/members/:id", memberHandlers.deleteMember);
```

The handlers in `routes/members.js` validate data, run SQL through the
connection pool in `db.js`, and return JSON. Express receives JSON request
bodies using `express.json()`. `cors` only permits the app's local origins
(`localhost` and `127.0.0.1` on the configured port); `helmet` adds standard
HTTP security headers.

### 4. Validate and process data in the backend

`validation.js` validates the request body shape, required first and last
names, name lengths, email format and length, and password length. It trims
names, trims and lowercases email, and checks that a member ID is a positive
safe integer. Passwords must be 8–72 UTF-8 bytes because bcrypt accepts at
most 72 bytes.

Handlers stop early when validation fails or a requested ID is invalid or
missing. Passwords are hashed with bcrypt before storage. SQL statements use
parameter placeholders (`?`) so submitted values are not assembled into SQL
text. API responses include public member fields only; password hashes are
never returned.

### 5. Store and refresh data

MySQL independently enforces required columns, maximum field sizes, unique
email, and non-empty names. After create, update, or delete succeeds,
`public/app.js` calls `GET /api/members` again and rebuilds the directory.
The browser inserts member values with `textContent`, not HTML strings.

## CRUD API

| HTTP method | Endpoint | Operation | Success status |
| --- | --- | --- | --- |
| `GET` | `/api/members` | List all members | `200` |
| `GET` | `/api/members/:id` | Fetch one member | `200` |
| `POST` | `/api/members` | Create a member | `201` |
| `PUT` | `/api/members/:id` | Update member details | `200` |
| `DELETE` | `/api/members/:id` | Delete a member | `200` |

Example create request:

```http
POST /api/members HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "firstName": "Jamie",
  "lastName": "Morgan",
  "email": "jamie@example.com",
  "password": "example-password"
}
```

Success responses have the form `{ "success": true, "data": ... }`. Errors
have the form `{ "success": false, "error": { "code": "...", "message": "...",
"fields": {} } }`; `fields` is included for validation errors. The frontend
handles network failures, unreadable responses, validation errors, conflicts
such as duplicate email (`409`), and missing records (`404`) without
redirecting away from the page.

## Conditions, loops, and asynchronous requests

- **Conditions:** frontend `if` statements choose create vs. update, check
  validation, and decide whether a password should be changed. Backend
  `if`/early returns handle invalid input, invalid IDs, missing records,
  duplicate emails, and missing delete targets.
- **Loops and iteration:** `for...of` in `renderMembers()` creates a row for
  every filtered member. `filter()` selects members matching the search term.
  `for...of` in the validation UI clears field errors, and `Object.entries()`
  iterates through API field errors.
- **Async handling:** `fetch`, bcrypt hashing, and MySQL operations are
  asynchronous. `async`/`await` lets each handler wait for its operation;
  `try`/`catch` returns a useful API error or UI notice, and `finally`
  re-enables the submit button.
- **Update branch:** if the update request includes a new password, the
  backend hashes and saves it; otherwise it updates name/email only.
- **Delete branch:** the browser asks for confirmation before calling the
  delete endpoint.

## Why `package.json` matters

`package.json` is the npm manifest for the application. It defines the project
name and entry point, requires Node.js 18+, lists dependencies, and defines
commands such as `npm start` (`node server.js`) and `npm test` (`node --test`).
This lets another developer install the same application dependencies with
`npm install` rather than adding libraries manually.

Important packages:

- `express` — HTTP server, middleware, and `app.get/post/put/delete` routes.
- `mysql2` — MySQL connection pool and prepared SQL execution.
- `cors` — restricts cross-origin requests to local development origins.
- `bcryptjs` — hashes passwords before they reach the database.
- `dotenv` — loads local `.env` settings into `process.env`.
- `helmet` — adds security-related HTTP headers.

The lock file records the resolved dependency versions for repeatable
installs. Do not commit `node_modules` or `.env`.

## Source files

- `index.html` — page markup and form inputs
- `public/app.js` — frontend validation, `fetch` calls, and directory rendering
- `public/styles.css` — responsive styles
- `server.js` — HTTP server, middleware, and explicit Express API routes
- `routes/members.js` — route handler implementations and SQL operations
- `validation.js` — backend validation and ID parsing
- `db.js` — MySQL connection pool configuration
- `database-guide.md` — database creation, schema, and SQL operations
- `fullstack-crud-faq.md` — common full-stack implementation questions

## Troubleshooting

- **Browser shows a CORS error or local-file warning:** start with `npm start`
  and open `http://localhost:3000`; do not open `index.html` using `file://`.
- **Database connection fails:** make sure MySQL is running and `.env` has
  the correct host, port, database name, username, and password.
- **Unknown database/table:** run the SQL setup in [database-guide.md](./database-guide.md).
- **Port already in use:** set a free `PORT` in `.env` and open that port in
  the browser.
- **Email already exists:** email is unique; edit the existing record or use
  a different email.
