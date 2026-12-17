import type { Tone } from "./types.js";

export function studentName(student: { data: Record<string, unknown> }): string {
  const name = student.data.full_name;
  return typeof name === "string" && name.trim() ? name : "Unnamed student";
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${second}`.toUpperCase();
}

export function levelLabel(level: string): string {
  if (level === "bachelor_diploma") return "Bachelor / Diploma";
  if (level === "master_phd") return "Master / PhD";
  return level;
}

export function statusTone(status: string): Tone {
  const s = status.toLowerCase();
  if (s.includes("reject")) return "danger";
  if (s.includes("accept")) return "success";
  if (s.includes("interview") || s.includes("fee paid")) return "info";
  if (s.includes("review") || s.includes("pending")) return "warning";
  if (s === "new") return "primary";
  return "neutral";
}

export function formatDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

