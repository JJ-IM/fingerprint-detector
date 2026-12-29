export interface FingerprintData {
  [key: string]: Record<string, unknown>;
  navigator: Record<string, unknown>;
  screen: Record<string, unknown>;
  hardware: Record<string, unknown>;
  webgl: Record<string, unknown>;
  canvas: Record<string, unknown>;
  audio: Record<string, unknown>;
  fonts: Record<string, unknown>;
  plugins: Record<string, unknown>;
  storage: Record<string, unknown>;
  network: Record<string, unknown>;
  permissions: Record<string, unknown>;
  features: Record<string, unknown>;
  timing: Record<string, unknown>;
  media: Record<string, unknown>;
  clientHints: Record<string, unknown>;
}
