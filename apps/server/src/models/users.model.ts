import { pgTable, uuid, varchar, boolean, timestamp, pgEnum, text, date } from 'drizzle-orm/pg-core';

// User roles: admin, manager, waiter, kitchen, delivery
export const userRoleEnum = pgEnum('user_role', [
  'admin',
  'manager', 
  'waiter',
  'kitchen',
  'delivery',
]);

// Marital status enum
export const maritalStatusEnum = pgEnum('marital_status', [
  'single',
  'married',
  'divorced',
  'widowed',
]);

// Gender enum
export const genderEnum = pgEnum('gender', [
  'male',
  'female',
  'other',
]);

// Users table: staff accounts (all roles)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  role: userRoleEnum('role').notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  
  // Profile
  profileImageUrl: varchar('profile_image_url', { length: 500 }), // Cloudinary URL
  
  // Personal Information
  dateOfBirth: date('date_of_birth'),
  gender: genderEnum('gender'),
  maritalStatus: maritalStatusEnum('marital_status'),
  bloodGroup: varchar('blood_group', { length: 10 }), // A+, B+, O+, AB+, A-, B-, O-, AB-
  
  // Address Information
  address: text('address'),
  city: varchar('city', { length: 100 }),
  state: varchar('state', { length: 100 }),
  pincode: varchar('pincode', { length: 10 }),
  
  // Emergency Contact
  emergencyContactName: varchar('emergency_contact_name', { length: 255 }),
  emergencyContactPhone: varchar('emergency_contact_phone', { length: 20 }),
  emergencyContactRelation: varchar('emergency_contact_relation', { length: 50 }), // Father, Mother, Spouse, Sibling, etc.
  
  // Identity Documents (PII - access restricted)
  aadharNumber: varchar('aadhar_number', { length: 255 }), // Encrypted
  panNumber: varchar('pan_number', { length: 20 }), // Plain text (10 chars: ABCDE1234F)
  
  // Bank Details (Financial - access restricted)
  bankAccountNumber: varchar('bank_account_number', { length: 255 }), // Encrypted
  bankName: varchar('bank_name', { length: 255 }),
  ifscCode: varchar('ifsc_code', { length: 20 }),
  accountHolderName: varchar('account_holder_name', { length: 255 }),
  
  // Employment Details
  joiningDate: date('joining_date'),
  employeeId: varchar('employee_id', { length: 50 }), // Custom employee ID
  designation: varchar('designation', { length: 100 }), // Senior Waiter, Head Chef, etc.
  department: varchar('department', { length: 100 }), // Kitchen, Service, Delivery, Management
  salary: varchar('salary', { length: 255 }), // Encrypted, stored as monthly salary in paise
});

// Sessions table: stores refresh tokens for active sessions
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  refreshToken: varchar('refresh_token', { length: 255 }).notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
