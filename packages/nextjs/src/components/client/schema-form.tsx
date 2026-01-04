"use client";

import { useState, useCallback } from "react";
import type { FormField } from "../../lib/schema";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";
import { Plus, Trash2 } from "lucide-react";

export interface SchemaFormProps {
  fields: FormField[];
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * SchemaForm - renders form fields from a FormField array
 * Handles nested objects and arrays
 */
export function SchemaForm({
  fields,
  value,
  onChange,
  className,
  disabled = false,
}: SchemaFormProps) {
  const handleFieldChange = useCallback(
    (fieldName: string, fieldValue: unknown) => {
      onChange({
        ...value,
        [fieldName]: fieldValue,
      });
    },
    [value, onChange]
  );

  return (
    <div className={cn("space-y-4", className)}>
      {fields.map((field) => (
        <FormFieldComponent
          key={field.name}
          field={field}
          value={value[field.name]}
          onChange={(v) => handleFieldChange(field.name, v)}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

interface FormFieldComponentProps {
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}

function FormFieldComponent({
  field,
  value,
  onChange,
  disabled = false,
}: FormFieldComponentProps) {
  const id = `field-${field.name}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-sm font-medium">
          {field.label}
          {field.required && <span className="text-destructive ml-1">*</span>}
        </Label>
      </div>

      {field.description && (
        <p className="text-xs text-muted-foreground">{field.description}</p>
      )}

      <FieldInput
        id={id}
        field={field}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}

interface FieldInputProps {
  id: string;
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}

function FieldInput({
  id,
  field,
  value,
  onChange,
  disabled = false,
}: FieldInputProps) {
  switch (field.type) {
    case "string":
      return (
        <StringField
          id={id}
          field={field}
          value={value as string}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "textarea":
      return (
        <TextareaField
          id={id}
          field={field}
          value={value as string}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "number":
      return (
        <NumberField
          id={id}
          field={field}
          value={value as number}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "boolean":
      return (
        <BooleanField
          id={id}
          field={field}
          value={value as boolean}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "select":
      return (
        <SelectField
          id={id}
          field={field}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "array":
      return (
        <ArrayField
          id={id}
          field={field}
          value={value as unknown[]}
          onChange={onChange}
          disabled={disabled}
        />
      );

    case "object":
      return (
        <ObjectField
          id={id}
          field={field}
          value={value as Record<string, unknown>}
          onChange={onChange}
          disabled={disabled}
        />
      );

    default:
      return (
        <Input
          id={id}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      );
  }
}

// String field
function StringField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: string | undefined;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const inputType = field.format === "email" ? "email" : field.format === "uri" ? "url" : "text";

  return (
    <Input
      id={id}
      type={inputType}
      value={value ?? (field.defaultValue as string) ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      minLength={field.minLength}
      maxLength={field.maxLength}
      pattern={field.pattern}
      required={field.required}
      disabled={disabled}
    />
  );
}

// Textarea field
function TextareaField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: string | undefined;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <textarea
      id={id}
      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      value={value ?? (field.defaultValue as string) ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      minLength={field.minLength}
      maxLength={field.maxLength}
      required={field.required}
      disabled={disabled}
    />
  );
}

// Number field
function NumberField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  disabled?: boolean;
}) {
  // Track the raw input value to allow intermediate states like "" or "1."
  const [inputValue, setInputValue] = useState<string>(
    value !== undefined ? String(value) : (field.defaultValue !== undefined ? String(field.defaultValue) : "")
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputValue(raw);

    if (raw === "" || raw === "-") {
      onChange(undefined);
      return;
    }

    const parsed = parseFloat(raw);
    if (!isNaN(parsed)) {
      onChange(parsed);
    }
  };

  return (
    <Input
      id={id}
      type="number"
      value={inputValue}
      onChange={handleChange}
      min={field.min}
      max={field.max}
      step={field.step ?? "any"}
      required={field.required}
      disabled={disabled}
    />
  );
}

// Boolean field (switch)
function BooleanField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: boolean | undefined;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const checked = value ?? (field.defaultValue as boolean) ?? false;

  return (
    <div className="flex items-center space-x-2">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
      />
      <Label htmlFor={id} className="text-sm text-muted-foreground cursor-pointer">
        {checked ? "Yes" : "No"}
      </Label>
    </div>
  );
}

// Select field
function SelectField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  disabled?: boolean;
}) {
  const options = field.options ?? [];
  const currentValue = value ?? field.defaultValue ?? "";

  return (
    <select
      id={id}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      value={String(currentValue)}
      onChange={(e) => {
        // Try to find the actual option value (preserving type)
        const selected = options.find((opt) => String(opt.value) === e.target.value);
        onChange(selected?.value ?? e.target.value);
      }}
      required={field.required}
      disabled={disabled}
    >
      {!field.required && <option value="">-- Select --</option>}
      {options.map((opt, idx) => (
        <option key={idx} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

// Array field
function ArrayField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: unknown[] | undefined;
  onChange: (value: unknown[]) => void;
  disabled?: boolean;
}) {
  const items = value ?? [];
  const itemField = field.items;

  const addItem = () => {
    const defaultValue = itemField?.defaultValue ?? (itemField?.type === "object" ? {} : "");
    onChange([...items, defaultValue]);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, itemValue: unknown) => {
    const newItems = [...items];
    newItems[index] = itemValue;
    onChange(newItems);
  };

  if (!itemField) {
    // Fall back to JSON input if we don't know the item type
    return (
      <textarea
        id={id}
        className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        value={JSON.stringify(items, null, 2)}
        onChange={(e) => {
          try {
            onChange(JSON.parse(e.target.value));
          } catch {
            // Invalid JSON
          }
        }}
        disabled={disabled}
      />
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <div className="flex-1">
            <FieldInput
              id={`${id}-${index}`}
              field={{ ...itemField, name: `${field.name}[${index}]`, required: false }}
              value={item}
              onChange={(v) => updateItem(index, v)}
              disabled={disabled}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => removeItem(index)}
            disabled={disabled}
            className="h-10 w-10 shrink-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={addItem}
        disabled={disabled}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" />
        Add Item
      </Button>
    </div>
  );
}

// Object field (nested fields)
function ObjectField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FormField;
  value: Record<string, unknown> | undefined;
  onChange: (value: Record<string, unknown>) => void;
  disabled?: boolean;
}) {
  const objValue = value ?? {};
  const nestedFields = field.fields ?? [];

  if (nestedFields.length === 0) {
    // Fall back to JSON input if we don't know the nested structure
    return (
      <textarea
        id={id}
        className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        value={JSON.stringify(objValue, null, 2)}
        onChange={(e) => {
          try {
            onChange(JSON.parse(e.target.value));
          } catch {
            // Invalid JSON
          }
        }}
        disabled={disabled}
      />
    );
  }

  return (
    <div className="border rounded-md p-4 space-y-4 bg-muted/30">
      <SchemaForm
        fields={nestedFields}
        value={objValue}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}
