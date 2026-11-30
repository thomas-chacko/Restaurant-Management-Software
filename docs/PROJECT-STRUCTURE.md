# Project Structure (2026 Standards)

## Overview

This document explains the backend folder structure following 2026 senior engineering best practices.

---

## 📁 Directory Structure

```
apps/server/
├── src/
│   ├── config/              # Configuration management
│   │   ├── env.ts          # Environment validation (Zod)
│   │   └── index.ts
│   │
│   ├── db/                  # Database layer
│   │   ├── connection.ts   # PostgreSQL client + Drizzle
│   │   └── index.ts
│   │
│   ├── models/              # Database models (Drizzle ORM)
│   │   ├── users.model.ts
│   │   ├── orders.model.ts
│   │   ├── menu.model.ts
│   │   ├── tables.model.ts
│   │   ├── delivery.model.ts
│   │   ├── stock.model.ts
│   │   ├── audit.model.ts
│   │   └── index.ts
│   │
│   ├── schemas/             # API validation (Zod)
│   │   ├── auth.schema.ts
│   │   ├── order.schema.ts
│   │   ├── user.schema.ts
│   │   ├── menu.schema.ts
│   │   ├── table.schema.ts
│   │   ├── delivery.schema.ts
│   │   ├── stock.schema.ts
│   │   └── index.ts
│   │
│   ├── middleware/          # Express middleware
│   │   ├── auth.middleware.ts
│   │   ├── error.middleware.ts
│   │   ├── validate.middleware.ts
│   │   └── index.ts
│   │
│   ├── routes/              # API routes
│   │   ├── auth.routes.ts
│   │   ├── user.routes.ts
│   │   ├── order.routes.ts
│   │   └── index.ts
│   │
│   ├── services/            # Business logic
│   │   ├── auth.service.ts
│   │   ├── order.service.ts
│   │   ├── billing.service.ts
│   │   └── index.ts
│   │
│   ├── utils/               # Utility functions
│   │   ├── logger.ts       # Logging
│   │   ├── errors.ts       # Custom error classes
│   │   ├── permissions.ts  # Permission checking
│   │   └── index.ts
│   │
│   ├── constants/           # Constants and enums
│   │   ├── roles.ts
│   │   ├── order-status.ts
│   │   └── index.ts
│   │
│   ├── types/               # TypeScript types
│   │   ├── express.d.ts    # Extend Express types
│   │   └── index.ts
│   │
│   ├── app.ts              # Express app setup
│   └── server.ts           # Server entry point
│
├── drizzle/                # Generated migrations
├── .env                    # Environment variables (never commit!)
├── .env.example            # Example env file
├── drizzle.config.ts       # Drizzle configuration
├── package.json
└── tsconfig.json
```

---

## 🎯 Folder Purposes

### `/config` - Configuration
**Purpose:** Centralized configuration management

**What goes here:**
- Environment variable validation (`env.ts`)
- Database config
- Third-party service configs (Cloudinary, Redis, etc.)

**Why separate:**
- Single source of truth for configs
- Type-safe environment access
- Validation at startup (fail fast)

**Example:**
```typescript
import { env } from './config';
console.log(env.PORT); // Type-safe, validated
```

---

### `/db` - Database Layer
**Purpose:** Database connection and schema exports

**What goes here:**
- PostgreSQL client setup
- Drizzle ORM instance
- Schema re-exports for convenience

**Why separate from models:**
- Avoids circular dependencies
- Clear separation: connection vs schema definition
- Easy to swap databases or ORMs

**Usage:**
```typescript
import { db } from './db';
import { users } from './models';

const allUsers = await db.select().from(users);
```

---

### `/models` - Database Schemas
**Purpose:** Define database table structures (Drizzle ORM)

**What goes here:**
- Table definitions
- Column definitions
- Relationships
- ENUMs

**Naming:** `*.model.ts` (not `*.schema.ts` to avoid confusion with validation schemas)

**Example:**
```typescript
// users.model.ts
export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: varchar('email', { length: 255 }).unique(),
  role: userRoleEnum('role').notNull(),
});
```

**NOT here:**
- Database queries (goes in services)
- Business logic (goes in services)
- Validation rules (goes in schemas)

---

### `/schemas` - API Validation
**Purpose:** Validate API request/response data (Zod)

**What goes here:**
- Request body validation
- Query parameter validation
- Response shape definitions

**Naming:** `*.schema.ts`

**Example:**
```typescript
// user.schema.ts
export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  role: z.enum(['admin', 'manager', 'waiter']),
});
```

**Why separate from models:**
- API shape ≠ Database shape
- Different validation rules (e.g., password vs password_hash)
- Multiple schemas can map to one model

---

### `/middleware` - Express Middleware
**Purpose:** Request/response processing

**What goes here:**
- Authentication (`auth.middleware.ts`)
- Authorization/permissions
- Error handling (`error.middleware.ts`)
- Request validation (`validate.middleware.ts`)
- Logging
- Rate limiting

**Example:**
```typescript
// auth.middleware.ts
export function authenticate(req, res, next) {
  const token = req.headers.authorization;
  // Verify JWT, attach user to req
  next();
}
```

---

### `/routes` - API Endpoints
**Purpose:** Define HTTP routes (thin controllers)

**What goes here:**
- Route definitions
- Call middleware
- Call services
- Return responses

**Keep them thin!** Business logic goes in services.

**Example:**
```typescript
// user.routes.ts
router.post('/users', 
  authenticate,
  authorize(['admin']),
  validate(createUserSchema),
  async (req, res) => {
    const user = await UserService.create(req.body);
    res.status(201).json({ success: true, data: user });
  }
);
```

---

### `/services` - Business Logic
**Purpose:** Core business logic and operations

**What goes here:**
- Order management
- Billing calculations
- State machine logic
- Complex queries
- Transactions
- Socket.IO events

**Example:**
```typescript
// order.service.ts
export class OrderService {
  async createOrder(data, user) {
    // 1. Validate items
    // 2. Calculate totals
    // 3. Apply discounts
    // 4. Create order + items (transaction)
    // 5. Update table status
    // 6. Emit socket event
    return order;
  }
}
```

**Why separate:**
- Testable without HTTP layer
- Reusable across different routes
- Easier to maintain complex logic

---

### `/utils` - Utilities
**Purpose:** Reusable helper functions

**What goes here:**
- Logger (`logger.ts`)
- Custom error classes (`errors.ts`)
- Permission checking (`permissions.ts`)
- Date/time helpers
- Format helpers

**Example:**
```typescript
// errors.ts
export class NotFoundError extends AppError {
  constructor(message = 'Not found') {
    super(404, message);
  }
}
```

---

### `/constants` - Constants
**Purpose:** Shared constants and enums

**What goes here:**
- Role definitions
- Order status enums
- Payment methods
- State machine rules
- Magic numbers

**Example:**
```typescript
// roles.ts
export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  WAITER: 'waiter',
} as const;
```

**Why separate:**
- Single source of truth
- Type-safe
- Easy to find and update
- Prevents magic strings

---

### `/types` - TypeScript Types
**Purpose:** Shared TypeScript type definitions

**What goes here:**
- Interface definitions
- Type aliases
- Express type extensions
- Utility types

**Example:**
```typescript
// express.d.ts
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}
```

---

## 🔄 Data Flow

```
1. Client Request
   ↓
2. Route Handler (routes/)
   ↓
3. Middleware (authenticate, validate)
   ↓
4. Service (business logic)
   ↓
5. Database (via Drizzle)
   ↓
6. Response
```

**Example:**
```typescript
// 1. Route
router.post('/orders', authenticate, validate(createOrderSchema), 
  async (req, res) => {
    // 2. Call service
    const order = await OrderService.create(req.body, req.user);
    res.json({ success: true, data: order });
  }
);

// 3. Service
class OrderService {
  async create(data, user) {
    // 4. Database operations
    return await db.transaction(async (tx) => {
      const order = await tx.insert(orders).values(...);
      await tx.insert(orderItems).values(...);
      return order;
    });
  }
}
```

---

## 📋 Best Practices

### ✅ DO:
- Keep routes thin (call services)
- Keep models simple (just schema definitions)
- Validate at the edge (routes/middleware)
- Use transactions for multi-step operations
- Log important actions
- Handle errors gracefully
- Use TypeScript strictly

### ❌ DON'T:
- Put business logic in routes
- Put queries in routes
- Trust client data without validation
- Use `any` type
- Ignore errors
- Hard-code values (use constants)
- Mix concerns (keep layers separate)

---

## 🚀 Starting the Server

```bash
# Development
npm run dev

# Production build
npm run build
npm start

# Type check
npm run typecheck

# Lint
npm run lint
```

---

## 🔧 Adding New Features

### 1. Add new database table:
```typescript
// models/example.model.ts
export const examples = pgTable('examples', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 255 }),
});
```

### 2. Add validation schema:
```typescript
// schemas/example.schema.ts
export const createExampleSchema = z.object({
  name: z.string().min(1),
});
```

### 3. Add service:
```typescript
// services/example.service.ts
export class ExampleService {
  async create(data) {
    return await db.insert(examples).values(data);
  }
}
```

### 4. Add routes:
```typescript
// routes/example.routes.ts
router.post('/examples', validate(createExampleSchema), async (req, res) => {
  const result = await ExampleService.create(req.body);
  res.json({ success: true, data: result });
});
```

### 5. Register routes:
```typescript
// app.ts
import exampleRoutes from './routes/example.routes';
app.use('/api/examples', exampleRoutes);
```

---

## 📚 Related Docs

- [Architecture.md](./Architecture.md) - System architecture and database design
- [business-rules.md](./business-rules.md) - Business logic and rules
- [AGENTS.md](../AGENTS.md) - AI agent working guidelines

---

**Last Updated:** 2024-11-18
