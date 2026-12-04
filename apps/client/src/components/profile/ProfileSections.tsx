"use client";

import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import {
  PROFILE_SECTIONS,
  formatDisplayValue,
  type ProfileFieldDef,
  type ProfileFieldKey,
  type ProfileFormValues,
} from "./profileFields";

const INPUT_CLASS =
  "h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm transition-colors focus:border-zinc-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

interface ProfileSectionsProps {
  fields: ProfileFieldDef[];
  values: ProfileFormValues;
  editing: boolean;
  isEditable: (field: ProfileFieldDef) => boolean;
  onChange: (key: ProfileFieldKey, value: string) => void;
  disabled?: boolean;
}

export function ProfileSections({ fields, values, editing, isEditable, onChange, disabled }: ProfileSectionsProps) {
  return (
    <div className="space-y-4">
      {PROFILE_SECTIONS.map((section) => {
        const sectionFields = fields.filter((field) => field.section === section.id);
        if (sectionFields.length === 0) return null;

        return (
          <section key={section.id} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-base font-semibold text-zinc-900">{section.title}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {sectionFields.map((field) => (
                <div key={field.key} className={cn(field.type === "textarea" && "sm:col-span-2")}>
                  {editing && isEditable(field) ? (
                    <ProfileFieldInput
                      field={field}
                      value={values[field.key]}
                      onChange={(value) => onChange(field.key, value)}
                      disabled={disabled}
                    />
                  ) : (
                    <ProfileFieldView label={field.label} value={formatDisplayValue(field, values[field.key])} />
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

interface ProfileFieldInputProps {
  field: ProfileFieldDef;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function ProfileFieldInput({ field, value, onChange, disabled }: ProfileFieldInputProps) {
  const id = `profile-${field.key}`;
  const label = (
    <label htmlFor={id} className="mb-1 block text-xs font-medium text-zinc-500">
      {field.label}
    </label>
  );

  if (field.type === "select") {
    const options = field.required
      ? field.options ?? []
      : [{ value: "", label: "Not set" }, ...(field.options ?? [])];
    return (
      <div>
        <span className="mb-1 block text-xs font-medium text-zinc-500">{field.label}</span>
        <Select value={value} onChange={onChange} options={options} placeholder="Not set" disabled={disabled} />
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div>
        {label}
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          maxLength={field.maxLength}
          disabled={disabled}
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm transition-colors focus:border-zinc-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
    );
  }

  const isRupees = field.type === "rupees";
  const inputType = isRupees ? "number" : field.type === "tel" ? "tel" : field.type === "date" ? "date" : "text";

  return (
    <div>
      {label}
      <input
        id={id}
        type={inputType}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        maxLength={isRupees ? undefined : field.maxLength}
        min={isRupees ? 0 : undefined}
        step={isRupees ? "0.01" : undefined}
        inputMode={isRupees ? "decimal" : undefined}
        disabled={disabled}
        className={INPUT_CLASS}
      />
    </div>
  );
}

function ProfileFieldView({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-1 break-words text-sm text-zinc-900">{value}</p>
    </div>
  );
}
