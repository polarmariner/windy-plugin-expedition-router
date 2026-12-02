import { getPointForecastData } from '@windy/fetch';
import type { LatLon } from '@windy/interfaces';

export interface SampleResult {
    index: number;
    lat: number;
    lon: number;
    data: unknown;
}

const MAX_POINTS = 15;
const CONCURRENCY = 2;

export class RouteSampler {
    private cache = new Map<string, unknown>();
    private activeJobId = 0;
    private controller: AbortController | null = null;
    private debounceTimer: ReturnType<typeof setTimeout> | null = null;

    /** Downsample any route to at most MAX_POINTS evenly spaced coordinates */
    private downsample(points: LatLon[]): LatLon[] {
        if (points.length <= MAX_POINTS) return points;
        const sampled: LatLon[] = [];
        const step = (points.length - 1) / (MAX_POINTS - 1);
        for (let i = 0; i < MAX_POINTS; i++) {
            sampled.push(points[Math.round(i * step)]);
        }
        return sampled;
    }

    private cacheKey(lat: number, lon: number, model: string): string {
        return `${lat.toFixed(2)},${lon.toFixed(2)},${model}`;
    }

    /** Cancel any in-flight route calculation and pending debounce */
    cancel(): void {
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = null;
        }
        this.activeJobId++;
        if (this.controller) {
            this.controller.abort();
            this.controller = null;
        }
    }

    /** Debounced entry point for automatic recalculations */
    scheduleSample(
        points: LatLon[],
        model: string,
        onComplete: (results: SampleResult[]) => void,
        onError?: (err: unknown) => void,
        delayMs = 500
    ): void {
        this.cancel();
        this.debounceTimer = setTimeout(() => {
            this.sampleRoute(points, model)
                .then((res) => {
                    if (res) onComplete(res);
                })
                .catch((err) => {
                    if (onError) onError(err);
                });
        }, delayMs);
    }

    /** Immediate guarded sampling with concurrency limit and caching */
    async sampleRoute(points: LatLon[], model: string): Promise<SampleResult[] | null> {
        this.cancel();

        const jobId = this.activeJobId;
        const controller = new AbortController();
        this.controller = controller;
        const { signal } = controller;

        const sampled = this.downsample(points);
        const results: SampleResult[] = new Array(sampled.length);
        let cursor = 0;

        const worker = async () => {
            while (cursor < sampled.length) {
                if (signal.aborted || jobId !== this.activeJobId) return;

                const idx = cursor++;
                const pt = sampled[idx];
                const key = this.cacheKey(pt.lat, pt.lon, model);

                if (this.cache.has(key)) {
                    results[idx] = { index: idx, lat: pt.lat, lon: pt.lon, data: this.cache.get(key) };
                    continue;
                }

                try {
                    const response = await getPointForecastData(model as never, {
                        lat: pt.lat,
                        lon: pt.lon,
                    });

                    // Guard again after async boundary
                    if (signal.aborted || jobId !== this.activeJobId) return;

                    const payload = response?.data ?? response;
                    this.cache.set(key, payload);
                    results[idx] = { index: idx, lat: pt.lat, lon: pt.lon, data: payload };
                } catch (err) {
                    if (signal.aborted || jobId !== this.activeJobId) return;
                    throw err;
                }
            }
        };

        const workers = Array.from({ length: Math.min(CONCURRENCY, sampled.length) }, () => worker());
        await Promise.all(workers);

        if (signal.aborted || jobId !== this.activeJobId) return null;
        return results;
    }
}