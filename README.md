# FindIt – Campus Lost & Found Platform

A web-based campus platform that helps students report, discover, and recover lost and found belongings within their college community.

## About the Project

**FindIt** is a Campus Lost & Found Platform designed to make it easier for students to reconnect with their lost belongings.

Students can report lost or found items, explore reported items, submit claims, and track their activities. Administrators can manage platform activities and review reports and claims.

## Features

### Student Features
- Student authentication and registration.
- Report lost and found items.
- Browse and explore reported items.
- View detailed item information.
- Submit claims for items.
- Track personal activity.
- Receive notifications.
- Manage student profile.

### Admin Features
- Admin authentication.
- Dashboard with platform overview.
- Manage reported items and claims.
- Manage categories and student records.
- Review reports.
- Audit logs for administrative activities.

## Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| Node.js | Backend runtime |
| Express.js | REST API development |
| PostgreSQL | Database |
| Firebase Authentication | User authentication |
| Firebase Admin SDK | Backend authentication support |
| Tailwind CSS | UI styling |
| Framer Motion | UI animations |
| Git & GitHub | Version control |

## Project Structure

```text
FindIt/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── config/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   └── server.js
│
├── index.html
├── package.json
├── vite.config.js
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Firebase project

### 1. Clone the Repository

```bash
git clone https://github.com/rohit-tayade/FindIt.git
cd FindIt
```

### 2. Install Root Dependencies

```bash
npm install
```

### 3. Install Backend Dependencies

```bash
cd server
npm install
```

### 4. Configure Environment Variables

Create the required `.env` files using your own credentials.

**Frontend (`client/.env`):**

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

**Backend (`server/.env`):**

```env
PORT=5000
CLIENT_URL=http://localhost:3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=findit_db
DB_USER=postgres
DB_PASSWORD=

FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

UPLOAD_MAX_SIZE_MB=
```

Configure your PostgreSQL database and Firebase Admin credentials before starting the application.

### 5. Run the Backend

From the `server` directory:

```bash
npm run dev
```

### 6. Run the Frontend

Open another terminal in the project root:

```bash
npm run dev
```

The frontend will be available at:

```text
http://localhost:3000
```

## Screenshots

Screenshots of the application will be added here.

## Future Improvements

- Production deployment.
- Persistent cloud-based image storage.
- Performance optimization.
- Additional platform improvements.

## Author

**Rohit Tayade**

- GitHub: [@rohit-tayade](https://github.com/rohit-tayade)
- LinkedIn: [Rohit Tayade](https://www.linkedin.com/in/rohit-tayade-117800312/)

---

If you find this project useful, consider giving it a ⭐ on GitHub!

**Built to make lost things find their way back.**
