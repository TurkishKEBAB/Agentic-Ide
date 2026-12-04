import type {
  AgentIdeApi,
  IpcResult,
  RecentWorkspace,
  SetupSummary,
} from '../../src/shared/ipc-contract';
import { NativeFiles } from './core/native-files';

/**
 * Masaüstü köprüsü. Electron'un sandbox'lı preload'u `window.agentIde` nesnesini verir;
 * tarayıcı demosunda bu nesne yoktur ve v3 bellek içi deneme projesiyle çalışır.
 */
export function desktopApi(): AgentIdeApi | null {
  const api: unknown = Reflect.get(window, 'agentIde');
  return api ? (api as AgentIdeApi) : null;
}

export type LocalFileState = 'clean' | 'dirty' | 'saving' | 'conflict' | 'readonly';

export interface LocalNode {
  id: string;
  label: string;
  depth: number;
  folder: boolean;
  up: string[];
}

const WORKSPACE_ERRORS: Record<string, string> = {
  BUSY: 'Açık dosya işleminin bitmesini bekle ve yeniden dene.',
  WORKSPACE_OPEN_IN_PROGRESS: 'Bir klasör açılıyor. İşlem tamamlandığında tekrar dene.',
  SAVE_IN_PROGRESS: 'Bu dosya kaydediliyor. İşlem tamamlandığında tekrar dene.',
  PROTECTED_PATH: 'Bu dosya çalışma alanının koruma kuralları kapsamında.',
  PROTECTION_UNAVAILABLE: 'Koruma kuralları doğrulanamadı. Dosyayı yeniden yüklemeyi dene.',
  READ_ONLY: 'Dosya salt okunur.',
  FILE_TOO_LARGE: 'Dosya editörün boyut sınırını aşıyor.',
  UNSUPPORTED_ENCODING: 'Editör bu dosyanın kodlamasını okuyamadı.',
  NOT_FOUND: 'Dosya çalışma alanında bulunamadı.',
  TARGET_CHANGED: 'Dosyanın diskteki sürümü değişti. Güncel sürümü inceleyebilirsin.',
  ROOT_CHANGED: 'Çalışma alanı değişti. Klasörü yeniden aç.',
};

/** Çalışma alanı hata kodunun Türkçe açıklaması. */
export function workspaceError(code: string): string {
  return (
    WORKSPACE_ERRORS[code] ??
    'Çalışma alanı işlemi tamamlanamadı. Dosyayı veya klasörü yeniden açıp tekrar dene.'
  );
}

export const SETUP_COPY = {
  local: 'Yalnızca yerel profil seçildi.',
  removed: 'Bulut anahtarı kaldırıldı.',
  cloud: 'Manuel hibrit profil etkinleştirildi.',
  unavailable: 'Güvenli depolama kullanılamıyor. Yerel profille devam edebilirsin.',
  failed: 'Ayarlar kaydedilemedi. Tekrar dene.',
  unreadable: 'Model ve gizlilik ayarları okunamadı.',
} as const;

/** Yerel klasör, dosya tamponları ve model/gizlilik kurulumu. Kararlar App'te verilir. */
export class Desktop {
  readonly native: NativeFiles;
  setup: SetupSummary | null = null;
  setupBusy = false;
  /** Durum çubuğundaki geçici ileti; boşsa temel durum gösterilir. */
  status = '';
  /** Klasör listesi bekleniyor. */
  loading = false;
  /** Liste, ana süreçteki girdi/derinlik sınırında durdu. */
  truncated = false;
  private setupRead = 0;

  constructor(readonly api: AgentIdeApi) {
    this.native = new NativeFiles(api);
  }

  get name(): string | null {
    return this.native.name;
  }
  get recent(): readonly RecentWorkspace[] {
    return this.setup?.recentWorkspaces ?? [];
  }
  get localOnly(): boolean {
    return this.setup?.profile !== 'manual-hybrid';
  }

  isFile(path: string): boolean {
    return this.native.entries.some((entry) => entry.kind === 'file' && entry.path === path);
  }
  isOpen(path: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.native.files, path);
  }
  /** Listelenen dosya yolları, Türkçe ad sırasıyla. */
  filePaths(): string[] {
    return this.native.entries
      .filter((entry) => entry.kind === 'file')
      .map((entry) => entry.path)
      .sort((a, b) => a.localeCompare(b, 'tr'));
  }
  text(path: string): string {
    return this.isOpen(path) ? (this.native.files[path] ?? '') : '';
  }
  dirty(path: string): boolean {
    return this.native.dirtyPaths().includes(path);
  }
  state(path: string): LocalFileState | null {
    return this.native.status(path);
  }
  /** Tek başına CR ya da karışık CRLF/LF içeren dosyalar bozulmasın diye salt okunur açılır. */
  mixedEndings(path: string): boolean {
    const endings: string[] = this.native.metadata(path)?.content.match(/\r\n|\r|\n/g) ?? [];
    return endings.includes('\r') || (endings.includes('\r\n') && endings.includes('\n'));
  }
  canEdit(path: string): boolean {
    return this.native.writable(path) && !this.mixedEndings(path);
  }
  /** Gezgin ağacı: klasörler kendi dosyalarından önce, Türkçe sıralama. */
  tree(): LocalNode[] {
    const nodes = new Map<string, LocalNode>();
    const add = (path: string, folder: boolean) => {
      const parts = path.split('/');
      parts.forEach((part, index) => {
        const id = parts.slice(0, index + 1).join('/');
        if (nodes.has(id)) return;
        nodes.set(id, {
          id,
          label: part,
          depth: index,
          folder: folder || index < parts.length - 1,
          up: parts.slice(0, index).map((_, upIndex) => parts.slice(0, upIndex + 1).join('/')),
        });
      });
    };
    for (const entry of this.native.entries) add(entry.path, entry.kind === 'directory');
    const key = (node: LocalNode) =>
      node.id
        .split('/')
        .map((part, index, all) => `${index < all.length - 1 || node.folder ? '0' : '1'}${part}`)
        .join('/');
    return [...nodes.values()].sort((a, b) =>
      key(a).localeCompare(key(b), 'tr', { sensitivity: 'base' }),
    );
  }

  /** Eski okumaların sonucu yok sayılır; null dönerse sonuç geçersizdir. */
  async refreshSetup(): Promise<{ ok: boolean } | null> {
    if (this.setupBusy) return null;
    const pending = ++this.setupRead;
    const result = await this.api.getSetup().catch(() => null);
    if (this.setupRead !== pending) return null;
    if (result?.ok) this.setup = result.value;
    return { ok: !!result?.ok };
  }

  /** Kurulum değişikliği; güvenli depolama yoksa yerel profile düşer. */
  async changeSetup(
    operation: () => Promise<IpcResult<SetupSummary>>,
    success: string,
  ): Promise<{ message: string; error: boolean } | null> {
    if (this.setupBusy) return null;
    this.setupBusy = true;
    this.setupRead++;
    const result = await operation().catch(() => null);
    this.setupBusy = false;
    if (result?.ok) {
      this.setup = result.value;
      return { message: success, error: false };
    }
    const unavailable = result?.error.code === 'SECURE_STORAGE_UNAVAILABLE';
    if (unavailable && this.setup)
      this.setup = { ...this.setup, profile: 'local-only', cloudAvailable: false };
    return { message: unavailable ? SETUP_COPY.unavailable : SETUP_COPY.failed, error: true };
  }
}
