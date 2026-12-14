# EventHub

A web application for managing events, participants and registrations, built with Node.js, Express, MongoDB, Mongoose, EJS and Bootstrap. Staff submit records and an Admin approves them.

**Live URL:** _add after deploying_

## Features

- Login and logout with sessions stored in MongoDB
- Two roles: Admin and Staff
- Create, view, edit and delete events, participants and registrations
- Admin approval for events, participants and registrations submitted by Staff
- Capacity limit: only approved registrations take a seat
- Search, filter, sort and pagination
- Dashboard with counts and a list of pending items
- User management (Admin only)
- Server-side validation, success and error messages, delete confirmation

## Roles

| Action | Admin | Staff |
|---|---|---|
| Add events, participants, registrations | Yes, approved right away | Yes, pending approval |
| Edit | Any record | Own records, which become pending again |
| Approve or reject | Yes | No |
| Cancel a registration | Any | Own |
| Delete | Yes | No |
| Manage users | Yes | No |

Pending and rejected records are visible only to Admin and the person who created them.

## Database collections

| Collection | Contents | References |
|---|---|---|
| `users` | Accounts, hashed password, role, active flag | |
| `events` | Title, venue, dates, capacity, status, approval | `createdBy` to `users` |
| `participants` | Name, email, encrypted phone, approval | `createdBy` to `users` |
| `registrations` | Status and notes | `event`, `participant`, `registeredBy` |
| `sessions` | Login sessions | |

`populate()` is used to show the creator on an event and the event, participant and staff member on a registration. A unique index stops the same participant registering twice for one event.

## Security

- Passwords are hashed with bcrypt (12 salt rounds) and never stored as plain text.
- Phone numbers are encrypted with AES-256-GCM. The database stores the IV, authentication tag and ciphertext.
- Session cookies use `httpOnly`, `sameSite=lax` and, in production, `secure`.
- The session is regenerated at login and destroyed at logout.
- Secrets are read from environment variables and are not committed.

## Setup

1. Install Node.js and create a MongoDB Atlas database.
2. In the `EventHub` folder, run `npm install`.
3. Copy `.env.example` to `.env` and fill in the values.
4. Run `npm run seed:admin` to create the Admin account.
5. Run `node scripts/seedData.js` to add fictional sample data.
6. Run `npm run dev` and open `http://localhost:3000`.

## Test accounts

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | _add demo password_ |
| Staff | _add username_ | _add demo password_ |

All sample data is fictional.
