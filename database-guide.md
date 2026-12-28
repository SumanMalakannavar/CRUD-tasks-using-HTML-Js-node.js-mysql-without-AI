# Database Guide: Schema, Queries, and Data Operations

This guide documents the MySQL database used by Member Manager. The application
expects a database named `crudtasks` by default (override with `DB_NAME` in
`.env`) and a table named `members`.

## Create the database and table

Run this SQL in MySQL Workbench or another MySQL client using an account with
database/table creation privileges:

```sql
CREATE DATABASE IF NOT EXISTS crudtasks
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE crudtasks;

CREATE TABLE IF NOT EXISTS members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(60) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT members_email_unique UNIQUE (email),
  CONSTRAINT members_first_name_not_empty
    CHECK (CHAR_LENGTH(TRIM(first_name)) > 0),
  CONSTRAINT members_last_name_not_empty
    CHECK (CHAR_LENGTH(TRIM(last_name)) > 0)
);
```

MySQL 8.0.16 or newer is required for enforced `CHECK` constraints.

## What each column does

| Column | Type | Purpose |
| --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | Auto-generated primary key |
| `first_name` | `VARCHAR(100)` | Required first name |
| `last_name` | `VARCHAR(100)` | Required last name |
| `email` | `VARCHAR(254)` | Required unique email; stored lowercase by the API |
| `password_hash` | `VARCHAR(60)` | bcrypt hash only; never plaintext password |
| `created_at` | `TIMESTAMP` | Automatically records row creation |
| `updated_at` | `TIMESTAMP` | Automatically records creation/update time |

The primary key identifies a member. The unique email constraint rejects
duplicate registrations even if two requests arrive at nearly the same time.
The name checks reject values containing only whitespace; the API trims names
before inserting them.

## Inspect the database

```sql
SHOW DATABASES;
USE crudtasks;
SHOW TABLES;
DESCRIBE members;
SHOW CREATE TABLE members;
```

To inspect member data without exposing password hashes:

```sql
SELECT id, first_name, last_name, email, created_at, updated_at
FROM members
ORDER BY created_at DESC, id DESC;
```

Do not include `password_hash` in general-purpose queries or exports.

## SQL operations used by the API

The snippets below show the logical SQL used for each operation. In the
application, `?` placeholders are supplied as a separate values array through
`mysql2/promise` `pool.execute()`; do not replace them by concatenating
user input.

### Create

The backend first validates fields and hashes the password with bcrypt, then
inserts the names, normalized email, and resulting hash:

```sql
INSERT INTO members (first_name, last_name, email, password_hash)
VALUES (?, ?, ?, ?);
```

The API then selects the newly created row's public fields by generated ID.
It returns `201 Created`. Registration should go through the API so plaintext
passwords are always hashed before storage.

### Read all members

```sql
SELECT id,
       first_name AS firstName,
       last_name AS lastName,
       email,
       created_at AS createdAt,
       updated_at AS updatedAt
FROM members
ORDER BY created_at DESC, id DESC;
```

The API omits `password_hash`; the browser renders the returned list.

### Read one member

```sql
SELECT id,
       first_name AS firstName,
       last_name AS lastName,
       email,
       created_at AS createdAt,
       updated_at AS updatedAt
FROM members
WHERE id = ?;
```

If the ID is invalid, the API returns `400`; if no row matches, it returns
`404`.

### Update member details

When a replacement password is provided, the backend hashes it and executes:

```sql
UPDATE members
SET first_name = ?,
    last_name = ?,
    email = ?,
    password_hash = ?
WHERE id = ?;
```

When the password is blank, the existing hash is left untouched:

```sql
UPDATE members
SET first_name = ?,
    last_name = ?,
    email = ?
WHERE id = ?;
```

Both variants then select and return the public member fields. A conflicting
email is rejected by the unique constraint and mapped to HTTP `409`.

### Delete

```sql
DELETE FROM members
WHERE id = ?;
```

The API checks the affected-row count and returns `404` when the ID did not
exist. A successful deletion returns the deleted ID.

## How MySQL2 is configured

`db.js` creates a promise-based connection pool:

```js
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "crudtasks",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  charset: "utf8mb4"
});
```

The server checks a connection when starting. API handlers await `pool.query`
or `pool.execute`; use `execute` with placeholders for statements containing
values from a request.

## Password and manual data handling

Never insert a plaintext password into `password_hash`. The app uses
`bcryptjs.hash(password, 12)` in the backend before inserting or updating a
password. Direct registration through SQL bypasses input validation and
password hashing; use the app/API for normal data entry.

## Troubleshooting

- **Unknown database:** create `crudtasks` above or set `DB_NAME` to a database
  you created.
- **Table not found:** run the `CREATE TABLE` statement after selecting the
  configured database.
- **Access denied:** update `DB_USER` and `DB_PASSWORD` in `.env` and ensure
  the MySQL user has privileges for this database.
- **Duplicate email:** choose another email or update the existing member.
- **Connection refused:** verify MySQL is running and `DB_HOST`/`DB_PORT` are
  correct.
