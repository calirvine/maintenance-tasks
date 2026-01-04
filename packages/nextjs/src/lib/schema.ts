/**
 * Schema utilities for converting Standard Schema / Zod to JSON Schema
 * and types for form generation
 */

import type { StandardSchemaV1 } from "@standard-schema/spec";
import { zodToJsonSchema } from "zod-to-json-schema";

/**
 * JSON Schema type for form generation
 * Simplified subset of JSON Schema that we support
 */
export interface JSONSchemaProperty {
  type?: "string" | "number" | "integer" | "boolean" | "array" | "object";
  title?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  items?: JSONSchemaProperty;
  properties?: Record<string, JSONSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean | JSONSchemaProperty;
}

export interface JSONSchemaObject {
  type: "object";
  properties: Record<string, JSONSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
  $schema?: string;
  title?: string;
  description?: string;
}

/**
 * Field definition for form rendering
 */
export interface FormField {
  name: string;
  type: "string" | "number" | "boolean" | "select" | "textarea" | "array" | "object";
  label: string;
  description?: string;
  required: boolean;
  defaultValue?: unknown;
  placeholder?: string;
  // For select fields
  options?: { label: string; value: unknown }[];
  // For number fields
  min?: number;
  max?: number;
  step?: number;
  // For string fields
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  // For nested types
  items?: FormField;
  fields?: FormField[];
}

/**
 * Detect if a schema is a Zod schema by checking for Zod-specific properties
 */
function isZodSchema(schema: StandardSchemaV1): boolean {
  // Zod schemas have a _def property and ~standard.vendor is "zod"
  return (
    schema["~standard"].vendor === "zod" ||
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    typeof (schema as any)._def !== "undefined"
  );
}

/**
 * Convert a Standard Schema (Zod) to JSON Schema
 * Falls back to empty schema if conversion fails
 */
export function schemaToJsonSchema(schema: StandardSchemaV1): JSONSchemaObject | null {
  try {
    if (isZodSchema(schema)) {
      // Use zod-to-json-schema for Zod schemas
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const jsonSchema = zodToJsonSchema(schema as any, {
        $refStrategy: "none",
        target: "jsonSchema7",
      });
      
      if (jsonSchema && typeof jsonSchema === "object" && "type" in jsonSchema && jsonSchema.type === "object") {
        return jsonSchema as unknown as JSONSchemaObject;
      }
    }
    
    // TODO: Add support for other Standard Schema libraries (Valibot, etc.)
    // Could check for StandardJSONSchemaV1 interface support
    
    return null;
  } catch (error) {
    console.error("Failed to convert schema to JSON Schema:", error);
    return null;
  }
}

/**
 * Convert a JSON Schema property name to a human-readable label
 */
function propertyNameToLabel(name: string): string {
  return name
    // Insert space before capitals: dryRun -> dry Run
    .replace(/([A-Z])/g, " $1")
    // Insert space before numbers: user2 -> user 2
    .replace(/(\d+)/g, " $1")
    // Capitalize first letter and trim
    .replace(/^./, (s) => s.toUpperCase())
    .trim();
}

/**
 * Determine the form field type from a JSON Schema property
 */
function getFieldType(prop: JSONSchemaProperty): FormField["type"] {
  // Enum values -> select
  if (prop.enum && prop.enum.length > 0) {
    return "select";
  }
  
  // Long strings or format: textarea
  if (prop.type === "string") {
    if (prop.format === "textarea" || (prop.maxLength && prop.maxLength > 500)) {
      return "textarea";
    }
    return "string";
  }
  
  if (prop.type === "number" || prop.type === "integer") {
    return "number";
  }
  
  if (prop.type === "boolean") {
    return "boolean";
  }
  
  if (prop.type === "array") {
    return "array";
  }
  
  if (prop.type === "object") {
    return "object";
  }
  
  // Default to string
  return "string";
}

/**
 * Convert a JSON Schema property to a FormField
 */
function propertyToField(
  name: string,
  prop: JSONSchemaProperty,
  required: boolean
): FormField {
  const fieldType = getFieldType(prop);
  
  const field: FormField = {
    name,
    type: fieldType,
    label: prop.title || propertyNameToLabel(name),
    description: prop.description,
    required,
    defaultValue: prop.default,
  };
  
  // Add type-specific properties
  if (fieldType === "select" && prop.enum) {
    field.options = prop.enum.map((value) => ({
      label: String(value),
      value,
    }));
  }
  
  if (fieldType === "number") {
    field.min = prop.minimum;
    field.max = prop.maximum;
    field.step = prop.type === "integer" ? 1 : undefined;
  }
  
  if (fieldType === "string" || fieldType === "textarea") {
    field.minLength = prop.minLength;
    field.maxLength = prop.maxLength;
    field.pattern = prop.pattern;
    field.format = prop.format;
  }
  
  // Handle nested array items
  if (fieldType === "array" && prop.items) {
    field.items = propertyToField("item", prop.items, false);
  }
  
  // Handle nested object properties
  if (fieldType === "object" && prop.properties) {
    field.fields = jsonSchemaToFormFields({
      type: "object",
      properties: prop.properties,
      required: prop.required,
    });
  }
  
  return field;
}

/**
 * Convert a JSON Schema object to an array of FormFields
 */
export function jsonSchemaToFormFields(schema: JSONSchemaObject): FormField[] {
  const fields: FormField[] = [];
  const requiredSet = new Set(schema.required || []);
  
  if (!schema.properties) {
    return fields;
  }
  
  for (const [name, prop] of Object.entries(schema.properties)) {
    const isRequired = requiredSet.has(name);
    fields.push(propertyToField(name, prop, isRequired));
  }
  
  // Sort: required fields first, then alphabetically
  fields.sort((a, b) => {
    if (a.required !== b.required) {
      return a.required ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
  
  return fields;
}

/**
 * Convert a Standard Schema directly to FormFields
 * Convenience function combining schemaToJsonSchema and jsonSchemaToFormFields
 */
export function schemaToFormFields(schema: StandardSchemaV1): FormField[] | null {
  const jsonSchema = schemaToJsonSchema(schema);
  if (!jsonSchema) {
    return null;
  }
  return jsonSchemaToFormFields(jsonSchema);
}
