"use client";

import { useState } from "react";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Search } from "lucide-react";

export interface TaskSearchProps {
  onSearch?: (query: string, filter?: string) => void;
  className?: string;
}

/**
 * TaskSearch - client component for searching and filtering tasks
 * Can be embedded in the Dashboard for client-side filtering
 */
export function TaskSearch({ onSearch, className }: TaskSearchProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const handleQueryChange = (value: string) => {
    setQuery(value);
    onSearch?.(value, filter);
  };

  const handleFilterChange = (value: string) => {
    setFilter(value);
    onSearch?.(query, value);
  };

  return (
    <div className={className}>
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Label htmlFor="search" className="sr-only">
            Search tasks
          </Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="search"
              type="text"
              placeholder="Search tasks..."
              value={query}
              onChange={(e) => handleQueryChange((e.target as HTMLInputElement).value)}
              className="pl-10"
            />
          </div>
        </div>

        <div className="sm:w-48">
          <Label htmlFor="filter" className="sr-only">
            Filter by status
          </Label>
          <Select value={filter} onValueChange={handleFilterChange}>
            <SelectTrigger id="filter">
              <SelectValue placeholder="Filter by..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tasks</SelectItem>
              <SelectItem value="active">Has Active Runs</SelectItem>
              <SelectItem value="no-overlap">Prevent Overlap</SelectItem>
              <SelectItem value="file-input">Has File Input</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

