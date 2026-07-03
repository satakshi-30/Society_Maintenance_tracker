# Society Maintenance Tracker — Offline Edition

This version runs locally with only Node.js. It uses no external npm packages and stores data in `data/db.json`.

## Requirements
- Node.js 18 or newer

## Run
1. Extract the ZIP.
2. Open Terminal / Command Prompt inside the extracted folder.
3. Run:
   `npm start`
   (or `node server.js`)
4. Open `http://localhost:5000`

## Demo accounts
- Resident: `ram1234@gmail.com` / `ram@234`
- Admin: `satakshisaxena105@gmail.com` / `psit@2027`

## Reset demo database
`npm run reset`

## Features
- Resident registration and login
- Admin/resident role-based access
- Raise complaint with category, description and optional photo
- Resident complaint tracking
- Full status history: timestamp, actor, note
- Admin status and priority updates
- Automatic overdue detection using configurable threshold
- Important notices pinned to top
- Admin dashboard: totals by status/category and overdue count
- Fully local/offline storage

## Configuration
Change `settings.overdueDays` in `data/db.json`.

## API
- POST `/api/auth/register`
- POST `/api/auth/login`
- GET `/api/me`
- GET/POST `/api/complaints`
- PATCH `/api/complaints/:id` (admin)
- GET/POST `/api/notices`
- GET `/api/dashboard` (admin)

## Note on email
This offline build does not send real email because email delivery requires an SMTP or email API connection. The application is designed to work fully offline; real email can be added later for hosted deployment.
