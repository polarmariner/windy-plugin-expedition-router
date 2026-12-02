import store from '@windy/store';

type GuardedKey = 'product' | 'overlay' | 'timestamp';

const GUARDED_KEYS: GuardedKey[] = ['product', 'overlay', 'timestamp'];

function getStore(): any {
    if (store && typeof (store as any).get === 'function') return store;
    const winStore = (window as any)?.W?.store;
    if (winStore && typeof winStore.get === 'function') return winStore;
    return null;
}

export class StoreGuard {
    private snapshot: Partial<Record<GuardedKey, unknown>> = {};
    private active = false;

    capture(): void {
        if (this.active) return;
        const s = getStore();
        if (!s) return;

        this.snapshot = {};
        for (const key of GUARDED_KEYS) {
            this.snapshot[key] = s.get(key);
        }
        this.active = true;
    }

    restore(): void {
        if (!this.active) return;
        const s = getStore();
        if (s && typeof s.set === 'function') {
            for (const key of GUARDED_KEYS) {
                const original = this.snapshot[key];
                if (original !== undefined && s.get(key) !== original) {
                    s.set(key, original);
                }
            }
        }
        this.snapshot = {};
        this.active = false;
    }
}