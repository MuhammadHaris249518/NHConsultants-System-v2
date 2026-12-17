import type { StudentLevel } from "@nhec/shared";

export interface User {
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "member";
}

export interface UserRow extends User {
  active: number | boolean;
  createdAt?: string;
}

export interface Student {
  id: number;
  refNo: string;
  level: StudentLevel;
  intake: string | null;
  assignedMember: number | null;
  status: string;
  data: Record<string, unknown>;
  version: number;
  deletedAt: string | null;
}

export interface DocumentItem {
  id: number;
  type: string;
  originalName: string;
  size: number;
  mimeType: string | null;
  internalOnly: boolean;
  version: number;
}

export interface ChecklistItem {
  key: string;
  label: { en: string; ur: string };
  required: boolean;
  internalOnly: boolean;
  received: boolean;
  documents: DocumentItem[];
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "primary";
