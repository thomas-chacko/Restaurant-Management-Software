import type { SelectOption } from "@/components/ui/Select";

export type Role = "admin" | "manager" | "waiter" | "kitchen" | "delivery";

// Profile as returned by GET /api/auth/me, PATCH /api/auth/me and GET /api/users/:id.
// Sensitive fields are absent from the response for non-admin viewers.
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone: string;
  isActive: boolean;
  profileImageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  bloodGroup?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  joiningDate?: string | null;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  salary?: string | null; // monthly salary in paise
  aadharNumber?: string | null;
  panNumber?: string | null;
  bankAccountNumber?: string | null;
  bankName?: string | null;
  ifscCode?: string | null;
  accountHolderName?: string | null;
}

export type SectionId = "basic" | "address" | "emergency" | "employment" | "identity" | "bank";

export const PROFILE_SECTIONS: { id: SectionId; title: string }[] = [
  { id: "basic", title: "Basic Information" },
  { id: "address", title: "Address" },
  { id: "emergency", title: "Emergency Contact" },
  { id: "employment", title: "Employment Details" },
  { id: "identity", title: "Identity Documents" },
  { id: "bank", title: "Bank Details" },
];

export type FieldType = "text" | "tel" | "date" | "select" | "textarea" | "rupees" | "upper";

export type ProfileFieldKey = Exclude<
  keyof UserProfile,
  "id" | "role" | "isActive" | "profileImageUrl" | "createdAt" | "updatedAt"
>;

export interface ProfileFieldDef {
  key: ProfileFieldKey;
  label: string;
  section: SectionId;
  type: FieldType;
  options?: SelectOption[];
  required?: boolean; // cannot be cleared
  maxLength?: number;
  readOnly?: boolean; // never editable from the UI
  selfEditable?: boolean; // the employee can edit their own value
  adminOnly?: boolean; // hidden from non-admin viewers
  sensitive?: boolean; // masked in read-only view
}

const GENDER_OPTIONS: SelectOption[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const MARITAL_OPTIONS: SelectOption[] = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widowed", label: "Widowed" },
];

const BLOOD_GROUP_OPTIONS: SelectOption[] = [
  "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-",
].map((value) => ({ value, label: value }));

export const PROFILE_FIELDS: ProfileFieldDef[] = [
  { key: "name", label: "Full name", section: "basic", type: "text", required: true, maxLength: 100, selfEditable: true },
  { key: "email", label: "Email", section: "basic", type: "text", readOnly: true },
  { key: "phone", label: "Phone", section: "basic", type: "tel", required: true, maxLength: 15, selfEditable: true },
  { key: "dateOfBirth", label: "Date of birth", section: "basic", type: "date", selfEditable: true },
  { key: "gender", label: "Gender", section: "basic", type: "select", options: GENDER_OPTIONS, selfEditable: true },
  { key: "maritalStatus", label: "Marital status", section: "basic", type: "select", options: MARITAL_OPTIONS, selfEditable: true },
  { key: "bloodGroup", label: "Blood group", section: "basic", type: "select", options: BLOOD_GROUP_OPTIONS, selfEditable: true },

  { key: "address", label: "Address", section: "address", type: "textarea", maxLength: 500, selfEditable: true },
  { key: "city", label: "City", section: "address", type: "text", maxLength: 100, selfEditable: true },
  { key: "state", label: "State", section: "address", type: "text", maxLength: 100, selfEditable: true },
  { key: "pincode", label: "Pincode", section: "address", type: "text", maxLength: 6, selfEditable: true },

  { key: "emergencyContactName", label: "Contact name", section: "emergency", type: "text", maxLength: 100, selfEditable: true },
  { key: "emergencyContactPhone", label: "Contact phone", section: "emergency", type: "tel", maxLength: 15, selfEditable: true },
  { key: "emergencyContactRelation", label: "Relation", section: "emergency", type: "text", maxLength: 50, selfEditable: true },

  { key: "employeeId", label: "Employee ID", section: "employment", type: "text", maxLength: 50 },
  { key: "designation", label: "Designation", section: "employment", type: "text", maxLength: 100 },
  { key: "department", label: "Department", section: "employment", type: "text", maxLength: 100 },
  { key: "joiningDate", label: "Joining date", section: "employment", type: "date" },
  { key: "salary", label: "Monthly salary", section: "employment", type: "rupees", adminOnly: true },

  { key: "aadharNumber", label: "Aadhar number", section: "identity", type: "text", maxLength: 12, adminOnly: true, sensitive: true },
  { key: "panNumber", label: "PAN number", section: "identity", type: "upper", maxLength: 10, adminOnly: true },

  { key: "bankAccountNumber", label: "Account number", section: "bank", type: "text", maxLength: 18, adminOnly: true, sensitive: true },
  { key: "bankName", label: "Bank name", section: "bank", type: "text", maxLength: 100, adminOnly: true },
  { key: "ifscCode", label: "IFSC code", section: "bank", type: "upper", maxLength: 11, adminOnly: true },
  { key: "accountHolderName", label: "Account holder name", section: "bank", type: "text", maxLength: 100, adminOnly: true },
];

export type ProfileFormValues = Record<ProfileFieldKey, string>;

function toInputValue(field: ProfileFieldDef, raw: string | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  if (field.type === "rupees") return (Number(raw) / 100).toFixed(2);
  if (field.type === "date") return raw.slice(0, 10);
  return raw;
}

// Converts a profile into editable form strings (rupees shown, dates as YYYY-MM-DD).
export function toFormValues(profile: UserProfile): ProfileFormValues {
  const values = {} as ProfileFormValues;
  for (const field of PROFILE_FIELDS) {
    values[field.key] = toInputValue(field, profile[field.key]);
  }
  return values;
}

function toPayloadValue(field: ProfileFieldDef, value: string): string {
  if (field.type === "rupees") return String(Math.round(Number(value) * 100));
  if (field.type === "upper") return value.toUpperCase();
  return value;
}

// Builds a PATCH body with only the changed fields.
// Cleared optional fields become null. Cleared required fields are sent as "" so the server rejects them.
export function buildProfilePayload(
  original: ProfileFormValues,
  values: ProfileFormValues,
  editableFields: ProfileFieldDef[],
): Record<string, string | null> {
  const payload: Record<string, string | null> = {};
  for (const field of editableFields) {
    const value = values[field.key].trim();
    if (value === original[field.key].trim()) continue;
    if (value === "") {
      payload[field.key] = field.required ? "" : null;
      continue;
    }
    payload[field.key] = toPayloadValue(field, value);
  }
  return payload;
}

function maskValue(value: string): string {
  return "•".repeat(Math.max(0, value.length - 4)) + value.slice(-4);
}

// Read-only display text for a form value.
export function formatDisplayValue(field: ProfileFieldDef, value: string): string {
  if (!value) return "—";
  if (field.type === "rupees") return `₹${Number(value).toFixed(2)}`;
  if (field.type === "date") {
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }
  if (field.type === "select") return field.options?.find((o) => o.value === value)?.label ?? value;
  if (field.sensitive) return maskValue(value);
  return value;
}
