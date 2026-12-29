/** SHA-256 해시. HTTPS나 localhost가 아니면 브라우저가 암호화 API를 막으므로 null */
export async function sha256Hex(
  input: string | Float32Array<ArrayBuffer>
): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}
