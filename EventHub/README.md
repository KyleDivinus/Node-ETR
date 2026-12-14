# EventHub

Staff-managed Event Registration and Management System using Node.js, Express, MongoDB, Mongoose, EJS, and Bootstrap (view layer to follow).

## Included in this starter
- MongoDB connection
- MongoDB-backed Express sessions
- User, Event, Participant, and Registration models
- bcrypt password hashing helper
- AES-256-GCM encryption utility for participant phone numbers
- Admin seed script

## Setup
1. Install Node.js 18 or later and MongoDB Atlas access.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your MongoDB URI and long random session secret.
5. Generate a 32-byte encryption key:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
6. Put the generated 64-character hex string in `ENCRYPTION_KEY`.
7. Set `ADMIN_PASSWORD` in `.env` (minimum 8 characters).
8. Run `npm run seed:admin`.
9. Run `npm run dev`.

## Collections and relationships
- `users`: Admin and Staff accounts.
- `events`: Event details; `createdBy` references `users`.
- `participants`: Participant name/email and encrypted phone; `createdBy` references `users`.
- `registrations`: References `events`, `participants`, and the staff user who created the registration.

A unique compound index prevents registering the same participant for the same event twice.

## Security notes
- Never commit `.env`, database credentials, session secrets, or encryption keys.
- Passwords are bcrypt hashes, not encrypted values.
- Encrypt phone numbers with `utils/encryption.js` before saving.
- Losing the encryption key means previously encrypted phone numbers cannot be decrypted.

Authentication routes, CRUD controllers, EJS pages, and deployment are the next development stage.
