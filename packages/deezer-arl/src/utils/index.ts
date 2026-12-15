import { randomBytes } from "node:crypto";

export const logMessage = (message: string) => console.error(`[*] ${message}`);

export const hex = (bytes: number) =>
  Array.from(randomBytes(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
