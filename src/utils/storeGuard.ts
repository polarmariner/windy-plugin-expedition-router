import { store } from '@windy/store';

type GuardedKey = 'product' | 'overlay' | 'timestamp';

const GUARDED_KEYS: GuardedKey[] = ['product', 'overlay', 'timestamp'];

export class StoreGuard {
    private snapshot: Partial<Record<GuardedKey, unknown>> = {};
    private active = false;

    capture(): void {
        if (this.active) return;
        this.snapshot = {};
        for (const key of GUARDED_KEYS) {
            this.snapshot[key] = store.get(key);
        }
        this.active = true;
    }

    restore(): void {
        if (!this.active) return;
        for (const key of GUARDED_KEYS) {
            const original = this.snapshot[key];
            if (original !== undefined && store.get(key) !== original) {
                store.set(key, original as never);
            }
        }
        this.snapshot = {};
        this.active = false;
    }
}