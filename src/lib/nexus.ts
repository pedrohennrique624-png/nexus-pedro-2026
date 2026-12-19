import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
export type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Profile = Row<"profiles">;
export const normalizeUsername = (v: string) => v.trim().toLowerCase();
export function validateUsername(v: string) {
  return /^[a-z0-9_]{3,24}$/.test(v) ? null : "Use de 3 a 24 letras minúsculas, números ou _.";
}
export function validateMessage(v: string, attachment: boolean) {
  if (!v.trim() && !attachment) return "Escreva uma mensagem ou adicione um arquivo.";
  if (v.length > 4000) return "A mensagem pode ter até 4.000 caracteres.";
  return null;
}
export function validateFile(file: Pick<File, "size" | "type">, avatar = false) {
  const types = avatar
    ? ["image/jpeg", "image/png", "image/webp"]
    : ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain"];
  if (!types.includes(file.type))
    return "Formato não permitido. Use JPG, PNG, WebP" + (avatar ? "." : ", PDF ou TXT.");
  if (file.size > (avatar ? 2 : 10) * 1024 * 1024)
    return `O arquivo deve ter até ${avatar ? 2 : 10} MB.`;
  return null;
}
export function errorText(error: unknown): string {
  const message =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "Não foi possível concluir. Tente novamente.";
  if (message.includes("duplicate key")) return "Este username, pedido ou convite já existe.";
  if (message.includes("Invalid login")) return "E-mail ou senha incorretos.";
  if (message.includes("Email not confirmed")) return "Confirme seu e-mail antes de entrar.";
  if (message.includes("rate limit"))
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  if (message.includes("Failed to fetch"))
    return "Não foi possível conectar. Verifique sua internet.";
  return message;
}
export function check<R extends { data?: unknown; error: unknown }>(result: R): NonNullable<R["data"]> {
  if (result.error) throw result.error;
  return result.data as NonNullable<R["data"]>;
}
export async function action(name: string, target: string | null = null, payload: Json = {}) {
  return check(await supabase.rpc("nexus_action", { action: name, ...(target ? { target } : {}), payload }));
}
export async function upload(file: File, userId: string, avatar = false) {
  const err = validateFile(file, avatar);
  if (err) throw new Error(err);
  const ext: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
    "text/plain": "txt",
  };
  const path = `${userId}/${avatar ? "avatar" : "attachment"}/${crypto.randomUUID()}.${ext[file.type]}`;
  check(await supabase.storage.from("nexus-files").upload(path, file, { contentType: file.type }));
  return path;
}
export async function signedUrl(path: string) {
  return check(await supabase.storage.from("nexus-files").createSignedUrl(path, 3600)).signedUrl;
}
export const dateLabel = (v: string) =>
  new Date(v).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
