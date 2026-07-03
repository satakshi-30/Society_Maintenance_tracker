# System Design Write-up

The application uses a lightweight client-server architecture designed to run completely offline. A static HTML/CSS/JavaScript frontend communicates with a Node.js HTTP API on localhost. Persistent data is stored in a JSON database file, removing the need to install or run MongoDB during evaluation.

Complaint history is embedded in each complaint as an append-only history array. Every history record contains the resulting status, timestamp, actor name, and an optional note. When a resident creates a complaint, an initial Open history entry is created. When an admin changes the status, the server updates the current status and appends a new history entry. This makes the current state fast to read while preserving a complete audit trail.

Overdue detection is calculated by the server. The configurable threshold is stored in settings.overdueDays. A complaint is overdue when its status is not Resolved and the elapsed time since creation exceeds the threshold. The API adds an isOverdue property to complaint responses and sorts overdue items first for admin review. This avoids scheduled jobs and works reliably in an offline environment.

Photo handling is implemented using browser FileReader conversion to a data URL. The encoded photo is sent with complaint JSON and stored locally. This approach is suitable for a small academic demonstration because it requires no cloud account or external service. For production deployment, the same field can be replaced by a Cloudinary or object-storage URL.

The notice board stores notices with an important Boolean flag. The server returns important notices first, followed by newest notices. Only admins can create notices, while both roles can read them.

Authentication uses server-generated session tokens. Passwords are SHA-256 hashed for this offline academic build, and role checks are enforced at API routes. For production, password hashing should be upgraded to bcrypt or Argon2 and sessions should use expiration and secure cookies.

Notification flow is intentionally separated from the core offline workflow. Real email cannot be delivered without network access. In a hosted version, status-change and important-notice creation events can call an email service adapter. Keeping this as an integration boundary allows the offline build to remain fully functional while making hosted email integration straightforward.
