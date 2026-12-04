import { z } from 'zod';
import { env } from '../config';

const ROLE_VALUES = ['admin', 'manager', 'waiter', 'kitchen', 'delivery'] as const;
const GENDER_VALUES = ['male', 'female', 'other'] as const;
const MARITAL_STATUS_VALUES = ['single', 'married', 'divorced', 'widowed'] as const;
const BLOOD_GROUP_VALUES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const phoneSchema = z.string().regex(/^\d{10}$/, 'Phone must be 10 digits');
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

// Only images uploaded through our own upload endpoint may be stored as a profile image
const profileImageUrlSchema = z
  .string()
  .max(500)
  .refine(
    (url) => url.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`),
    { message: 'Profile image must be an uploaded image URL' },
  )
  .nullable();

// Fields a user may edit on their own profile
const selfProfileShape = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  phone: phoneSchema.optional(),
  profileImageUrl: profileImageUrlSchema.optional(),
  dateOfBirth: dateSchema.nullable().optional(),
  gender: z.enum(GENDER_VALUES).nullable().optional(),
  maritalStatus: z.enum(MARITAL_STATUS_VALUES).nullable().optional(),
  bloodGroup: z.enum(BLOOD_GROUP_VALUES).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  pincode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits').nullable().optional(),
  emergencyContactName: z.string().trim().max(255).nullable().optional(),
  emergencyContactPhone: phoneSchema.nullable().optional(),
  emergencyContactRelation: z.string().trim().max(50).nullable().optional(),
};

// Extra fields only an admin may set on any user
const adminProfileShape = {
  role: z.enum(ROLE_VALUES, {
    errorMap: () => ({ message: 'Invalid role' }),
  }).optional(),
  joiningDate: dateSchema.nullable().optional(),
  employeeId: z.string().trim().max(50).nullable().optional(),
  designation: z.string().trim().max(100).nullable().optional(),
  department: z.string().trim().max(100).nullable().optional(),
  aadharNumber: z.string().regex(/^\d{12}$/, 'Aadhar must be 12 digits').nullable().optional(),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'PAN must be in format ABCDE1234F')
    .nullable()
    .optional(),
  bankAccountNumber: z.string().regex(/^\d{6,18}$/, 'Account number must be 6 to 18 digits').nullable().optional(),
  bankName: z.string().trim().max(255).nullable().optional(),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC must be in format ABCD0XXXXXX')
    .nullable()
    .optional(),
  accountHolderName: z.string().trim().max(255).nullable().optional(),
  // Monthly salary as a whole number of paise
  salary: z.string().regex(/^\d{1,12}$/, 'Salary must be a whole number of paise').nullable().optional(),
};

const hasAtLeastOneField = (data: Record<string, unknown>) =>
  Object.values(data).some((value) => value !== undefined);

export const createUserSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  role: z.enum(['admin', 'manager', 'waiter', 'kitchen', 'delivery'], {
    errorMap: () => ({ message: 'Invalid role' }),
  }),
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
});

// Self-service profile update (PATCH /api/auth/me)
export const updateProfileSchema = z
  .object(selfProfileShape)
  .refine(hasAtLeastOneField, { message: 'At least one field must be provided' });

// Admin update of any user (PATCH /api/users/:id)
export const updateUserSchema = z
  .object({ ...selfProfileShape, ...adminProfileShape })
  .refine(hasAtLeastOneField, { message: 'At least one field must be provided' });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});
