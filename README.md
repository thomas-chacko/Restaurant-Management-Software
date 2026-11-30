# Restaurant Management Software

A full-stack restaurant management system for handling orders, billing, delivery, kitchen operations, inventory, and staff management with real-time updates.

---

## 🎯 Overview

This system manages all aspects of restaurant operations for a single location:

- **Waiters** take orders and manage tables
- **Kitchen** tracks orders live and marks them ready
- **Managers** handle billing, assign delivery riders, and manage operations
- **Delivery staff** deliver orders and hand in cash
- **Admins** manage staff, menu, tables, tax, inventory, and reports

---

## 🏗️ Architecture

```
apps/
├── server/   # Node.js + Express API (Backend)
└── client/   # Next.js web app (All roles: Admin, Manager, Waiter, Kitchen, Delivery)
```

All roles are served from a single Next.js app with role-based routing.

---

## 🚀 Tech Stack

### Backend
- **Node.js** + **Express** + **TypeScript**
- **Drizzle ORM** (PostgreSQL)
- **Zod** (Validation)
- **Socket.IO** (Real-time updates)
- **argon2** (Password hashing)
- **JWT** (Authentication)

### Frontend
- **Next.js 15+** (App Router) - All roles
- **TypeScript** + **Tailwind CSS**
- **Shadcn/ui** (UI components)
- **React Query** (Data fetching)
- **Socket.IO client** (Real-time)

### Database & Storage
- **PostgreSQL** (Neon in production, Docker locally)
- **Cloudinary** (Image storage)
- **Redis** (Future: queues, Socket.IO adapter)

---

## 📋 Prerequisites

- **Node.js** 20+ LTS
- **npm**
- **PostgreSQL** 15+ (or Docker)
- **Git**

---

## 🛠️ Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd Restaurant-Management-Software
```

### 2. Install dependencies

```bash
npm run install:all
```

### 3. Set up environment variables

```bash
cp apps/server/.env.example apps/server/.env
cp apps/client/.env.example apps/client/.env

# Edit with your values
nano apps/server/.env
```

**apps/server/.env**
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/restaurant_db
JWT_SECRET=your-secret-key-min-32-chars
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

**apps/client/.env**
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
```

### 4. Set up the database

```bash
# Start PostgreSQL in Docker
docker run -d \
  --name restaurant-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=restaurant_db \
  -p 5432:5432 \
  postgres:15

# Run migrations
cd apps/server && npm run db:migrate
```

### 5. Start development

```bash
npm run dev
```

This starts:
- **Backend API**: http://localhost:3001
- **Web App**: http://localhost:3000

---

## 📦 Commands

```bash
# Install
npm run install:all       # Install all dependencies

# Development
npm run dev               # Start all apps
npm run dev:server        # Backend only
npm run dev:client        # Frontend only

# Build
npm run build             # Build all apps
npm run build:server
npm run build:client

# Quality
npm run lint              # Lint all apps
npm run test              # Test all apps

# Clean
npm run clean             # Remove build artifacts

# Database (run from apps/server)
npm run db:generate       # Generate migrations from schema
npm run db:migrate        # Apply migrations
npm run db:studio         # Open Drizzle Studio (DB browser)
```

---

## 👥 User Roles

| Role | Access |
|------|--------|
| **Admin** | Full system access, staff management, reports |
| **Manager** | Orders, billing, delivery assignment, reports |
| **Waiter** | Take orders, manage tables |
| **Kitchen** | View orders, mark ready |
| **Delivery** | View assigned orders, deliver, hand in cash |

---

## 🔄 Order Flow

### Dine-in
```
Waiter creates order → Kitchen cooks → Waiter serves → Manager bills → Completed
```

### Delivery
```
Waiter creates order → Kitchen cooks → Manager assigns rider →
Rider delivers → Rider hands in cash → Manager closes → Completed
```

---

## 🔐 Security

- Passwords hashed with **argon2id**
- **JWT** authentication with httpOnly cookies
- Every API route checks **role permissions** server-side
- All inputs validated with **Zod**
- SQL injection protected via **Drizzle ORM**
- All sensitive actions written to **audit_logs**

---

## 💰 Money Handling

All money stored as **integer paise** (₹1 = 100 paise).

```
₹150.00 → stored as 15000
₹99.50  → stored as 9950
```

This prevents floating-point rounding errors.

---

## 📡 Real-time Updates

Socket.IO powers live updates:

- Kitchen sees new orders instantly
- Order status changes update all screens
- Delivery assignments notify riders

---

## 📁 Project Structure

```
Restaurant-Management-Software/
├── apps/
│   ├── server/
│   │   └── src/
│   │       ├── config/       # Environment validation
│   │       ├── db/           # Database connection
│   │       ├── models/       # Drizzle schemas
│   │       ├── schemas/      # Zod validation
│   │       ├── routes/       # HTTP endpoints
│   │       ├── services/     # Business logic
│   │       ├── middleware/   # Auth, error handling
│   │       ├── utils/        # Logger, errors, permissions
│   │       ├── constants/    # Roles, order status
│   │       ├── types/        # TypeScript types
│   │       ├── app.ts        # Express app
│   │       └── server.ts     # Entry point
│   │
│   └── client/
│       └── app/
│           ├── (auth)/       # Login page
│           ├── (admin)/      # Admin routes
│           ├── (waiter)/     # Waiter routes
│           ├── (kitchen)/    # Kitchen routes
│           └── (delivery)/   # Delivery routes
│
├── docs/
│   ├── Architecture.md       # System architecture & DB design
│   ├── business-rules.md     # Business logic & workflows
│   └── PROJECT-STRUCTURE.md  # Folder structure guide
│
├── package.json
├── .gitignore
├── README.md
└── AGENTS.md
```

---

## 📚 Documentation

- **[Architecture](./docs/Architecture.md)** - System design and database schema
- **[Business Rules](./docs/business-rules.md)** - Workflows, roles, and constraints
- **[Project Structure](./docs/PROJECT-STRUCTURE.md)** - Folder structure guide
- **[AGENTS.md](./AGENTS.md)** - Rules for AI assistants working on this project

---

## 🚢 Deployment

### Backend (Railway / Render / Fly.io)
```bash
cd apps/server
npm run build
npm start
```

### Frontend (Vercel)
Connect your repo — Vercel auto-detects Next.js.

### Environment Variables
Set in your hosting platform:
- `DATABASE_URL` (Neon PostgreSQL)
- `JWT_SECRET`
- `CLOUDINARY_*` credentials
- `CORS_ORIGIN`

---

## 🧪 Testing

```bash
npm run test              # All tests
cd apps/server && npm test   # Server only
cd apps/client && npm test   # Client only
```

---

## 🐛 Troubleshooting

### Port already in use
```bash
lsof -ti:3001 | xargs kill -9   # Kill backend
lsof -ti:3000 | xargs kill -9   # Kill frontend
```

### Database connection error
```bash
docker restart restaurant-db
```

### Clean install
```bash
npm run clean
npm run install:all
```

---

## 📄 License

[Your License Here]
