/** Ajan isteğinin sabitleri. */
export const exampleRequest = 'AuthSession arayüzüne expiresAt: Date ekle';

/** Simüle edilen ajan modelleri; seçim bir sonraki isteğe uygulanır. */
export const modelLabels = {
  local: 'Yerel · Qwen2.5 Coder',
  cloud: 'Bulut · GPT-4.1 mini',
};
export type ModelId = keyof typeof modelLabels;

export interface TaskRequest {
  id: string;
  text: string;
  model: ModelId;
  time: number;
}

/** Onay, bir plan sürümü ve grup seçimi için 10 dakika geçerlidir. */
export const APPROVAL_MS = 10 * 60 * 1000;
