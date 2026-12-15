import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type GameId = 'texas' | 'wenzhou' | 'sichuan';
export interface PersonalStats {
  total: { net: number; hands: number };
  games: Partial<Record<GameId, { net: number; hands: number; updatedAt: number }>>;
}
type FileData = Record<string, Partial<Record<GameId, { net: number; hands: number; updatedAt: number }>>>;

/** Synchronous, atomic JSON stats store. Without a path it stays in memory (tests). */
export class StatsStore {
  private data: FileData = {};
  constructor(readonly path?: string, private log: (...args: unknown[]) => void = console.error) {
    if (!path) return;
    try {
      this.data = JSON.parse(readFileSync(path, 'utf8')) as FileData;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.log('[stats] unreadable file, starting empty', e);
        try { renameSync(path, `${path}.corrupt-${Date.now()}`); } catch { /* best effort */ }
      }
    }
  }
  private key(token: string) { return createHash('sha256').update(token).digest('hex'); }
  get(token: string): PersonalStats {
    const games = this.data[this.key(token)] ?? {};
    const values = Object.values(games);
    return { total: { net: values.reduce((n, g) => n + (g?.net ?? 0), 0), hands: values.reduce((n, g) => n + (g?.hands ?? 0), 0) }, games: structuredClone(games) };
  }
  add(token: string, game: GameId, net: number, hands = 1): PersonalStats {
    const key = this.key(token);
    const games = this.data[key] ?? (this.data[key] = {});
    const previous = games[game] ?? { net: 0, hands: 0, updatedAt: 0 };
    games[game] = { net: previous.net + net, hands: previous.hands + hands, updatedAt: Date.now() };
    this.flush();
    return this.get(token);
  }
  private flush() {
    if (!this.path) return;
    mkdirSync(dirname(this.path), { recursive: true });
    const temp = `${this.path}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(this.data), { mode: 0o600 });
    renameSync(temp, this.path);
  }
}
