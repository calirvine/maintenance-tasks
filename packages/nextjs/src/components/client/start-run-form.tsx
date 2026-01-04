"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { useToast } from "../../hooks/use-toast";
import { startRunAction } from "../../lib/actions";
import { Loader2 } from "lucide-react";
import type { FormField } from "../../lib/schema";
import { SchemaForm } from "./schema-form";

export interface StartRunFormProps {
  taskId: string;
  /**
   * Form fields generated from the task's params schema
   * If provided, renders a dynamic form; otherwise shows a simple submit button
   */
  formFields?: FormField[];
  className?: string;
  /**
   * Base path for redirects after starting a run
   * @default ""
   */
  basePath?: string;
}

/**
 * StartRunForm - client component for starting a new task run
 * Uses server actions for form submission
 * 
 * When formFields are provided, renders a dynamic form based on the schema.
 * Otherwise, renders a simple submit button for tasks without parameters.
 */
export function StartRunForm({ taskId, formFields, className, basePath = "" }: StartRunFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [params, setParams] = useState<Record<string, unknown>>(() => {
    // Initialize with default values from form fields
    if (!formFields) return {};
    const defaults: Record<string, unknown> = {};
    for (const field of formFields) {
      if (field.defaultValue !== undefined) {
        defaults[field.name] = field.defaultValue;
      }
    }
    return defaults;
  });
  const [showJson, setShowJson] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const result = await startRunAction(taskId, params);

      toast({
        title: "Run started successfully",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        description: `Run ID: ${(result as any).run?.id || "created"}`,
      });

      // Reset form to defaults
      if (formFields) {
        const defaults: Record<string, unknown> = {};
        for (const field of formFields) {
          if (field.defaultValue !== undefined) {
            defaults[field.name] = field.defaultValue;
          }
        }
        setParams(defaults);
      } else {
        setParams({});
      }
      
      // Redirect to run detail page
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((result as any).run?.id) {
        if (typeof window !== "undefined") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          window.location.href = `${basePath}/runs/${(result as any).run.id}`;
        }
      }
    } catch (error) {
      toast({
        title: "Failed to start run",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // If no form fields, show a simple submit button
  if (!formFields || formFields.length === 0) {
    return (
      <form onSubmit={handleSubmit} className={className}>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Starting...
            </>
          ) : (
            "Start Run"
          )}
        </Button>
      </form>
    );
  }

  // Show the dynamic form
  return (
    <form onSubmit={handleSubmit} className={className}>
      <div className="space-y-6">
        {/* Toggle between form and JSON view */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowJson(false)}
            className={`text-xs px-2 py-1 rounded ${
              !showJson 
                ? "bg-primary text-primary-foreground" 
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            Form
          </button>
          <button
            type="button"
            onClick={() => setShowJson(true)}
            className={`text-xs px-2 py-1 rounded ${
              showJson 
                ? "bg-primary text-primary-foreground" 
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            JSON
          </button>
        </div>

        {showJson ? (
          <div className="space-y-2">
            <Label htmlFor="params-json">Parameters (JSON)</Label>
            <textarea
              id="params-json"
              className="flex min-h-[200px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-mono"
              value={JSON.stringify(params, null, 2)}
              onChange={(e) => {
                try {
                  const parsed = JSON.parse(e.target.value || "{}");
                  setParams(parsed);
                } catch {
                  // Invalid JSON, ignore
                }
              }}
              disabled={isSubmitting}
            />
          </div>
        ) : (
          <SchemaForm
            fields={formFields}
            value={params}
            onChange={setParams}
            disabled={isSubmitting}
          />
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Starting...
            </>
          ) : (
            "Start Run"
          )}
        </Button>
      </div>
    </form>
  );
}
