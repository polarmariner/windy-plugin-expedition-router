<svelte:window
    on:keydown={(e) => e.key === 'Escape' && ((popoutOpen = false), (guideOpen = false))}
    on:pointermove={onPointerMove}
    on:pointerup={onPointerUp}
/>

<div class="plugin__mobile-header">
    {title}
</div>

<!-- SINGLE-SCROLL RIGHT-HAND CONTROL CENTRE (inside Windy rhpane) -->
<section
    class="plugin__content exp-pane"
    on:dragenter={onGpxDragEnter}
    on:dragover={onGpxDragOver}
    on:dragleave={onGpxDragLeave}
    on:drop={onGpxDrop}
>
    {#if gpxDragOver}
        <div class="gpx-drop-overlay">
            <div class="gpx-drop-box">
                <span class="gpx-drop-icon">📂</span>
                <strong>Drop GPX to Load Route</strong>
            </div>
        </div>
    {/if}

    <div class="cc-header">
        <span class="cc-title">⚙ Route Controls</span>
        <div class="cc-header-btns">
            {#if samples.length > 0}
                <button class="pill-btn" on:click={printPassagePdf} title="Print passage forecast PDF">
                    PDF ({pdfStepHours}h)
                </button>
            {/if}
            <button class="pill-btn" on:click={() => (guideOpen = true)} title="User Guide">?</button>
            <button
                class="close-btn"
                type="button"
                title="Close {title}"
                aria-label="Close {title}"
                on:click={closePlugin}
            >
                ×
            </button>
        </div>
    </div>

    <div class="cc-body">
        <!-- Primary Actions -->
        <div class="cc-section">
            <div class="cc-row">
                <button class="pill-btn {plotting ? 'pill-btn--amber' : ''}" on:click={() => (plotting = !plotting)}>
                    {plotting ? 'Plotting ON' : 'Plot Waypoints'}
                </button>
                <button class="pill-btn" on:click={() => (routeEditorOpen = !routeEditorOpen)}>
                    {routeEditorOpen ? 'Hide WPs' : 'Edit WPs'}
                </button>
                <button
                    class="pill-btn pill-btn--green"
                    on:click={sampleWeatherAlongRoute}
                    disabled={sampling || waypoints.length < 2}
                >
                    {sampling ? `${sampleProgress}` : 'Calculate'}
                </button>
                {#if sampling}
                    <button class="pill-btn pill-btn--red" on:click={cancelSampling}>Stop</button>
                {/if}
            </div>
            <div class="cc-hint">Tip: Right-click any WP dot on the map to delete it.</div>

            {#if routeEditorOpen}
                <div class="cc-wp-drawer">
                    <div class="wp-row" style="margin-bottom: 6px;">
                        <label class="cc-field">
                            Route Default Spd:
                            <input class="num-input" type="number" step="0.5" min="1" max="40" bind:value={defaultRouteSpeedKt} /> kt
                        </label>
                        <button class="pill-btn" on:click={applyDefaultSpeedToAllLegs} title="Apply default speed to all existing legs">
                            Apply All
                        </button>
                    </div>

                    {#each waypoints as wp, i}
                        <div class="wp-card">
                            <div class="wp-row">
                                <strong>WP {i + 1}</strong>
                                <input class="ddm-input" type="text" value={formatDdm(wp.lat, true)} on:change={(e) => updateWpCoord(i, 'lat', e.currentTarget.value)} />
                                <input class="ddm-input" type="text" value={formatDdm(wp.lon, false)} on:change={(e) => updateWpCoord(i, 'lon', e.currentTarget.value)} />
                                <button class="pill-btn pill-btn--ghost" on:click={() => removeWaypoint(i)} title="Delete WP">✕</button>
                            </div>
                            {#if i < waypoints.length - 1}
                                <div class="wp-row" style="margin-top: 4px;">
                                    <span class="leg-meta">
                                        → WP {i + 2}: {legs[i]?.distNm.toFixed(1) ?? '0.0'} NM · {legs[i]?.bearing.toFixed(0) ?? '0'}°
                                    </span>
                                    <label class="cc-field">
                                        Spd:
                                        <input class="num-input" type="number" step="0.5" min="1" max="40" bind:value={wp.legSpeedKt} on:change={recalculateRoute} /> kt
                                    </label>
                                    <button class="pill-btn" on:click={() => insertMidWaypoint(i)}>+ Mid WP</button>
                                </div>
                            {/if}
                        </div>
                    {/each}
                    {#if waypoints.length === 0}
                        <div class="empty-hint">Click "Plot Waypoints" and click on the map, or drop a .gpx file here.</div>
                    {/if}
                </div>
            {/if}
        </div>

        <!-- Departure & Timezone -->
        <div class="cc-section">
            <div class="cc-label">
                Departure ({useLocalTime ? 'Local' : 'UTC'})
                <button class="mini-link" on:click={toggleTimeZoneMode}>Switch to {useLocalTime ? 'UTC' : 'Local'}</button>
            </div>
            <div class="cc-row">
                <input class="cc-input" type="datetime-local" value={departureInputValue} on:change={onDepartureInput} />
                <button class="pill-btn" on:click={setDepartureNow}>Now</button>
            </div>
            <div class="cc-row" style="margin-top: 6px;">
                <span class="cc-muted">Shift: <strong>{shiftHours >= 0 ? `+${shiftHours}h` : `${shiftHours}h`}</strong></span>
                <input class="cc-range" type="range" min="-24" max="48" step="1" bind:value={shiftHours} on:input={onShiftSlider} />
            </div>
        </div>

        <!-- Direct Thresholds -->
        <div class="cc-section">
            <div class="cc-label">Alert Thresholds</div>
            <div class="cc-row">
                <label class="cc-field">
                    Wave ≤ <input class="num-input" type="number" step="0.2" min="0.2" bind:value={maxWaveLimitM} on:change={onThresholdChange} /> m
                </label>
                <label class="cc-field">
                    Wind ≤ <input class="num-input" type="number" step="1" min="5" bind:value={maxWindLimitKt} on:change={onThresholdChange} /> kt
                </label>
            </div>
        </div>

        <!-- Model & Intervals -->
        <div class="cc-section">
            <div class="cc-label">Model & Sampling</div>
            <div class="cc-row">
                <select class="cc-select" bind:value={selectedModel} on:change={saveWorkingState}>
                    <option value="auto">Auto (Map)</option>
                    <option value="ecmwf">ECMWF</option>
                    <option value="gfs">GFS</option>
                </select>
                <select class="cc-select" bind:value={stepMinutes} on:change={saveWorkingState}>
                    <option value={60}>1h step</option>
                    <option value={30}>30m step</option>
                </select>
                <select class="cc-select" bind:value={pdfStepHours} on:change={saveWorkingState}>
                    <option value={1}>PDF 1h</option>
                    <option value={3}>PDF 3h</option>
                    <option value={6}>PDF 6h</option>
                </select>
            </div>
        </div>

        <!-- Live NMEA -->
        <div class="cc-section">
            <div class="cc-label">Live NMEA Ship Position</div>
            <div class="cc-row">
                <input class="cc-input" style="flex: 1;" type="text" bind:value={nmeaWsUrl} placeholder="ws://localhost:8085" />
                <button class="pill-btn {nmeaConnected ? 'pill-btn--amber' : ''}" on:click={toggleNmeaWs}>
                    {nmeaConnected ? 'Disc' : 'Conn'}
                </button>
            </div>
            {#if shipPos}
                <div class="cc-row" style="margin-top: 5px;">
                    <span class="ship-ok">{formatDdm(shipPos.lat, true)}, {formatDdm(shipPos.lon, false)}</span>
                    <button class="pill-btn pill-btn--blue" on:click={snapWp1ToShip}>Snap WP1</button>
                </div>
            {/if}
        </div>

        <!-- Global Tides -->
        <div class="cc-section">
            <div class="cc-label">WorldTides API (7d Cached)</div>
            <div class="cc-row">
                <input class="cc-input" style="flex: 1;" type="password" bind:value={worldTidesKey} on:change={saveTideKey} placeholder="WorldTides key" />
                <select class="cc-select" bind:value={tidePrecision} on:change={saveWorkingState} title="Coarse saves credits offshore; Accurate is best for coastal passages">
                    <option value="coarse">Coarse</option>
                    <option value="accurate">Accurate</option>
                </select>
            </div>
        </div>

        <!-- Saved Routes & GPX -->
        <div class="cc-section">
            <div class="cc-label">Saved Routes & GPX</div>
            <div class="cc-row">
                <select class="cc-select" style="flex: 1;" bind:value={activeArchiveId} on:change={loadSelectedArchive}>
                    <option value="">-- Saved Routes --</option>
                    {#each archives as item}
                        <option value={item.id}>{item.name}</option>
                    {/each}
                </select>
                <button class="pill-btn" on:click={saveCurrentArchive}>Save</button>
                {#if activeArchiveId}
                    <button class="pill-btn pill-btn--red" on:click={deleteSelectedArchive}>Del</button>
                {/if}
            </div>
            <div class="cc-row" style="margin-top: 6px;">
                <button class="pill-btn" on:click={exportArchiveJson}>Backup</button>
                <label class="pill-btn">
                    GPX In
                    <input type="file" accept=".gpx" on:change={handleGpxImport} hidden />
                </label>
                <button class="pill-btn" on:click={exportGpx}>GPX Out</button>
                <button class="pill-btn pill-btn--red" on:click={clearRoute} title="Start a fresh blank route">New / Clear</button>
            </div>
        </div>

        <!-- Table Columns -->
        <div class="cc-section">
            <div class="cc-label">Table Columns</div>
            <div class="cc-checks">
                <label><input type="checkbox" bind:checked={cols.icon} on:change={saveWorkingState} /> Wx</label>
                <label><input type="checkbox" bind:checked={cols.wind} on:change={saveWorkingState} /> Wind</label>
                <label><input type="checkbox" bind:checked={cols.waves} on:change={saveWorkingState} /> Waves</label>
                <label><input type="checkbox" bind:checked={cols.wavePower} on:change={saveWorkingState} /> W.Pwr</label>
                <label><input type="checkbox" bind:checked={cols.current} on:change={saveWorkingState} /> Current</label>
                <label><input type="checkbox" bind:checked={cols.tide} on:change={saveWorkingState} /> Tide</label>
                <label><input type="checkbox" bind:checked={cols.precip} on:change={saveWorkingState} /> Precip</label>
                <label><input type="checkbox" bind:checked={cols.vis} on:change={saveWorkingState} /> Vis/Cld</label>
                <label><input type="checkbox" bind:checked={cols.pressure} on:change={saveWorkingState} /> MSLP</label>
                <label><input type="checkbox" bind:checked={cols.temp} on:change={saveWorkingState} /> Temp</label>
                <label><input type="checkbox" bind:checked={cols.astro} on:change={saveWorkingState} /> Sunrise</label>
            </div>
        </div>

        <!-- PDF Columns -->
        <div class="cc-section">
            <div class="cc-label">PDF Printout Columns</div>
            <div class="cc-checks">
                <label><input type="checkbox" bind:checked={pdfCols.icon} on:change={saveWorkingState} /> Wx</label>
                <label><input type="checkbox" bind:checked={pdfCols.wind} on:change={saveWorkingState} /> Wind</label>
                <label><input type="checkbox" bind:checked={pdfCols.waves} on:change={saveWorkingState} /> Waves</label>
                <label><input type="checkbox" bind:checked={pdfCols.wavePower} on:change={saveWorkingState} /> W.Pwr</label>
                <label><input type="checkbox" bind:checked={pdfCols.current} on:change={saveWorkingState} /> Current</label>
                <label><input type="checkbox" bind:checked={pdfCols.tide} on:change={saveWorkingState} /> Tide</label>
                <label><input type="checkbox" bind:checked={pdfCols.precip} on:change={saveWorkingState} /> Precip</label>
                <label><input type="checkbox" bind:checked={pdfCols.vis} on:change={saveWorkingState} /> Vis/Cld</label>
                <label><input type="checkbox" bind:checked={pdfCols.pressure} on:change={saveWorkingState} /> MSLP</label>
                <label><input type="checkbox" bind:checked={pdfCols.temp} on:change={saveWorkingState} /> Temp</label>
                <label><input type="checkbox" bind:checked={pdfCols.astro} on:change={saveWorkingState} /> Sunrise</label>
            </div>
        </div>

        <div class="cc-row" style="margin-top: 2px;">
            <button class="pill-btn" on:click={resetWidgetPosition}>Reset Viewer Pos</button>
            <button class="pill-btn pill-btn--ghost" on:click={closePlugin}>Close Plugin</button>
        </div>
    </div>
</section>

<!-- FLOATING VIEWING CENTRE (positioned above Windy's bottom timeline) -->
<div
    class="exp-viewer {minimized ? 'exp-viewer--min' : ''}"
    style={widgetPos ? `left: ${widgetPos.left}px; top: ${widgetPos.top}px; bottom: auto; transform: none;` : ''}
>
    <header class="exp-header" on:pointerdown={onHeaderPointerDown} title="Drag Viewing Centre">
        <div class="exp-brand">
            <span class="exp-title">{title}</span>
            <span class="exp-meta">
                {waypoints.length} WP{waypoints.length === 1 ? '' : 's'} · {totalDistanceNm.toFixed(1)} NM
                {#if samples.length > 0}
                    · {formatEta(samples[0].ts)} → {formatEta(samples[samples.length - 1].ts)} {useLocalTime ? 'LOC' : 'UTC'}
                {/if}
            </span>
        </div>

        <div class="exp-actions" on:pointerdown|stopPropagation>
            {#if samples.length > 0}
                <button class="pill-btn" on:click={() => (popoutOpen = true)}>Pop-Out</button>
            {/if}
            <button class="pill-btn" on:click={() => (minimized = !minimized)} title={minimized ? 'Expand' : 'Minimize'}>
                {minimized ? '▲' : '▼'}
            </button>
        </div>
    </header>

    <!-- Scrubber (Always visible when samples exist, even when minimized) -->
    {#if samples.length > 0}
        <div class="scrubber-strip">
            <span class="scrub-badge">
                {formatEta(samples[selectedRowIdx >= 0 ? selectedRowIdx : 0]?.ts)} {useLocalTime ? 'LOC' : 'UTC'}
                · L{(samples[selectedRowIdx >= 0 ? selectedRowIdx : 0]?.legIndex ?? 0) + 1}
                · {samples[selectedRowIdx >= 0 ? selectedRowIdx : 0]?.windKt ?? '—'}kt
            </span>
            <input
                type="range"
                min="0"
                max={samples.length - 1}
                step="1"
                value={selectedRowIdx >= 0 ? selectedRowIdx : 0}
                on:input={(e) => selectSampleRow(samples[Number(e.currentTarget.value)], Number(e.currentTarget.value))}
            />
        </div>
    {/if}

    {#if !minimized}
        <div class="exp-body">
            {#if sampleStatus}
                <div class="status-line">{sampleStatus}</div>
            {/if}

            {#if legSummaries.length > 0}
                <div class="leg-summary-strip">
                    {#each legSummaries as ls}
                        <div class="leg-pill {ls.alerts > 0 ? 'leg-pill--alert' : ''}">
                            <strong>L{ls.legIndex + 1}</strong> {ls.distNm.toFixed(1)} NM · {ls.startEta}→{ls.endEta} · Max {ls.maxWindKt}kt ·
                            <span class="badge">{ls.alerts} over</span>
                        </div>
                    {/each}
                </div>
            {/if}

            <!-- Transposed Forecast Table (Parameters Vertical, Times Horizontal) -->
            {#if samples.length > 0}
                <div class="table-wrap table-wrap--transposed">
                    <table class="transposed-table">
                        <thead>
                            <tr>
                                <th class="sticky-col">ETA ({useLocalTime ? 'LOC' : 'UTC'})</th>
                                {#each samples as s, idx}
                                    <th
                                        id="exp-col-{idx}"
                                        class="time-col {s.overLimit ? 'col-alert' : ''} {selectedRowIdx === idx ? 'col-selected' : ''}"
                                        on:click={() => selectSampleRow(s, idx)}
                                    >
                                        {formatEta(s.ts)}
                                    </th>
                                {/each}
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <th class="sticky-col">Leg / Spd</th>
                                {#each samples as s, idx}
                                    <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                        L{s.legIndex + 1} · {s.speedKt}kt
                                    </td>
                                {/each}
                            </tr>

                            {#if cols.icon}
                                <tr>
                                    <th class="sticky-col">Wx</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.wxIcon ?? '—'}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.wind}
                                <tr>
                                    <th class="sticky-col">Wind / Gust</th>
                                    {#each samples as s, idx}
                                        <td
                                            class={selectedRowIdx === idx ? 'col-selected' : ''}
                                            style="background: {windBgColor(s.windKtNum)};"
                                            on:click={() => selectSampleRow(s, idx)}
                                        >
                                            {s.windKt ?? '—'}/{s.gustKt ?? '—'}
                                            {#if s.windDirDeg != null}
                                                <span class="dir-arrow" style="transform: rotate({s.windDirDeg}deg)">↓</span> {s.windDirDeg}°
                                            {/if}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.waves}
                                <tr>
                                    <th class="sticky-col">Wind Wave</th>
                                    {#each samples as s, idx}
                                        <td
                                            class={selectedRowIdx === idx ? 'col-selected' : ''}
                                            style="background: {waveBgColor(parseFloat(s.windWaveM || '0') || undefined)};"
                                            on:click={() => selectSampleRow(s, idx)}
                                        >
                                            {s.windWaveM ?? '—'}m ({s.windWaveP ?? '—'}s)
                                            {#if s.windWaveDirDeg != null}
                                                <span class="dir-arrow" style="transform: rotate({s.windWaveDirDeg}deg)">↓</span>
                                            {/if}
                                        </td>
                                    {/each}
                                </tr>
                                <tr>
                                    <th class="sticky-col">Swell</th>
                                    {#each samples as s, idx}
                                        <td
                                            class={selectedRowIdx === idx ? 'col-selected' : ''}
                                            style="background: {waveBgColor(parseFloat(s.swellM || '0') || undefined)};"
                                            on:click={() => selectSampleRow(s, idx)}
                                        >
                                            {s.swellM ?? '—'}m ({s.swellP ?? '—'}s)
                                            {#if s.swellDirDeg != null}
                                                <span class="dir-arrow" style="transform: rotate({s.swellDirDeg}deg)">↓</span>
                                            {/if}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.wavePower}
                                <tr>
                                    <th class="sticky-col">Wave Pwr</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.wavePowerKw ?? '—'} kW/m
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.current}
                                <tr>
                                    <th class="sticky-col">Current (kt)</th>
                                    {#each samples as s, idx}
                                        <td
                                            class={selectedRowIdx === idx ? 'col-selected' : ''}
                                            style="background: {currentBgColor(s.currentKtNum, s.currentDirDeg, s.legBearing)};"
                                            on:click={() => selectSampleRow(s, idx)}
                                        >
                                            {s.currentKt ?? 'N/A'}
                                            {#if s.currentDirDeg != null}
                                                <span class="dir-arrow" style="transform: rotate({s.currentDirDeg}deg)">↑</span> {s.currentDirDeg}°
                                            {/if}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.tide}
                                <tr>
                                    <th class="sticky-col">Tide</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.tideDisplay ?? 'N/A'}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.precip}
                                <tr>
                                    <th class="sticky-col">Precip / Snow</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.precipMm ?? '—'} / {s.snowMm ?? '—'}mm
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.vis}
                                <tr>
                                    <th class="sticky-col">Vis / Cloud</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.visKm ?? '—'} / {s.cloudPct ?? '—'}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.pressure}
                                <tr>
                                    <th class="sticky-col">MSLP</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.mslp ?? '—'} hPa
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.temp}
                                <tr>
                                    <th class="sticky-col">Air / SST</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.airTemp ?? '—'}° / {s.sst ?? '—'}°
                                        </td>
                                    {/each}
                                </tr>
                            {/if}

                            {#if cols.astro}
                                <tr>
                                    <th class="sticky-col">Sunrise / Set</th>
                                    {#each samples as s, idx}
                                        <td class={selectedRowIdx === idx ? 'col-selected' : ''} on:click={() => selectSampleRow(s, idx)}>
                                            {s.sunrise ?? '—'}/{s.sunset ?? '—'} {s.moonIcon ?? ''}
                                        </td>
                                    {/each}
                                </tr>
                            {/if}
                        </tbody>
                    </table>
                </div>
            {/if}
        </div>
    {/if}
</div>

<!-- Full Pop-Out User Guide (Captain's Field Notes + Technical Truth) -->
{#if guideOpen}
    <div class="modal-backdrop" on:click|self={() => (guideOpen = false)}>
        <div class="guide-modal">
            <div class="modal-header">
                <strong>{title} — Bridge & Technical Guide</strong>
                <button class="pill-btn pill-btn--ghost" on:click={() => (guideOpen = false)}>✕ Close</button>
            </div>
            <div class="guide-body">
                <h3>Quick Start on the Bridge</h3>
                <p>1. Set your <strong>Route Default Spd</strong> if needed, click <strong>Plot Waypoints</strong>, and click along your intended track (or drop a <code>.gpx</code> file onto the Control Centre). Right-click any waypoint dot on the map to delete it. 2. Open <strong>Edit WPs</strong> to fine-tune DDM coordinates, insert mid-leg waypoints, or give an individual leg a slower/faster speed for weather routing. 3. Choose your Departure time (UTC or Local) and click green <strong>Calculate</strong>. 4. Scrub the timeline in the Viewing Centre to watch your ETA, weather, current alignment, and the cyan vessel marker step down the track.</p>

                <h3>What Each Number Means — And Where It Comes From</h3>
                <p><strong>ETAs & Leg Speeds:</strong> Arrival times are calculated straight from leg distance (great-circle/rhumb approximation between WPs) and the leg speed you set—never auto-shifted by model currents, so you stay in command of your speed plan. <strong>Wind, Waves & Swell:</strong> Atmospheric wind and primary swell (<code>swell1</code>) are pulled from Windy's selected atmospheric and wave models, while local wind waves (height, period, and direction) are pulled from Open-Meteo Marine so wind sea is never mixed with combined significant wave height. <strong>Wave Power:</strong> Uses Windy's wave energy field (<code>wavesPower</code>) or a deep-water energy estimate (P ≈ 0.49 · Hs² · Te in kW/m) from the dominant wave train—useful for judging how hard sea state will work the hull, though shallow water and refraction change real-world behavior. <strong>Currents, Visibility & Clouds:</strong> Pulled from Open-Meteo Marine and Forecast models. Current cells shade green when setting with your leg bearing (cos alignment above 0.25) and red when opposing (cos alignment below -0.25); treat that as directional context alongside your chart and local knowledge.</p>

                <h3>Why "Nearest-Neighbor" Matters to a Captain</h3>
                <p>Under the hood, the planner uses <strong>nearest-neighbor timestamp matching</strong>: for each point along your route, it picks the single closest raw forecast step from Windy, Open-Meteo, and WorldTides rather than drawing a curved line between hours. Smoothing between two hourly steps can hide a sharp wind shift or puff—snapping to the closest actual grid step keeps the raw model numbers honest. The status line shows the largest time gap (<code>nearest ≤Xm</code>) between a route ETA and the underlying model step.</p>

                <h3>Global Tides (WorldTides) & Saving Credits</h3>
                <p>Paste a free/paid key from <code>worldtides.info</code> into the Control Centre (saved locally in your browser). One WorldTides call pulls up to 7 days of heights, which are cached locally by time window and grid cell so shifting departure or re-running within that window spends zero extra credits. Use <strong>Coarse</strong> (~2° grid) offshore so tweaking ocean waypoints does not burn extra calls, and switch to <strong>Accurate</strong> (~0.1° grid) for coastal passages. Note: tide heights show elevation and rising/falling (<code>↑</code>/<code>↓</code>) trend, not localized tidal stream knots.</p>

                <h3>Live NMEA Ship Position</h3>
                <p>Send NMEA 0183 (<code>RMC</code> / <code>GGA</code>) over TCP from OpenCPN or your shipboard bridge feed to a local WebSocket relay on <code>ws://localhost:8085</code>, click <strong>Conn</strong>, and use <strong>Snap WP1</strong> to start your passage plan from your live fix.</p>

                <div class="guide-credit">
                    Marine Passage Planner · v{version} · Julian McGale (julianmcgale.com)
                </div>
            </div>
        </div>
    </div>
{/if}

<!-- Large Centered Pop-Out Table Modal -->
{#if popoutOpen && samples.length > 0}
    <div class="modal-backdrop" on:click|self={() => (popoutOpen = false)}>
        <div class="modal-card">
            <div class="modal-header">
                <div>
                    <strong>{title} — Passage Forecast</strong>
                    <span class="exp-meta">
                        {totalDistanceNm.toFixed(1)} NM · Dep {departureInputValue} {useLocalTime ? 'LOC' : 'UTC'} · Limits: {maxWaveLimitM}m / {maxWindLimitKt}kt
                    </span>
                </div>
                <div class="exp-actions">
                    <button class="pill-btn" on:click={printPassagePdf}>PDF ({pdfStepHours}h)</button>
                    <button class="pill-btn pill-btn--ghost" on:click={() => (popoutOpen = false)}>✕ Close</button>
                </div>
            </div>
            <div class="modal-col-bar">
                <label><input type="checkbox" bind:checked={cols.icon} on:change={saveWorkingState} /> Wx</label>
                <label><input type="checkbox" bind:checked={cols.wind} on:change={saveWorkingState} /> Wind/Gust</label>
                <label><input type="checkbox" bind:checked={cols.waves} on:change={saveWorkingState} /> Wave/Swell</label>
                <label><input type="checkbox" bind:checked={cols.wavePower} on:change={saveWorkingState} /> Wave Pwr</label>
                <label><input type="checkbox" bind:checked={cols.current} on:change={saveWorkingState} /> Current</label>
                <label><input type="checkbox" bind:checked={cols.tide} on:change={saveWorkingState} /> Tide</label>
                <label><input type="checkbox" bind:checked={cols.precip} on:change={saveWorkingState} /> Precip</label>
                <label><input type="checkbox" bind:checked={cols.vis} on:change={saveWorkingState} /> Vis/Cloud</label>
                <label><input type="checkbox" bind:checked={cols.pressure} on:change={saveWorkingState} /> MSLP</label>
                <label><input type="checkbox" bind:checked={cols.temp} on:change={saveWorkingState} /> Air/SST</label>
                <label><input type="checkbox" bind:checked={cols.astro} on:change={saveWorkingState} /> Sunrise/Set</label>
            </div>
            <div class="modal-table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>ETA ({useLocalTime ? 'LOC' : 'UTC'})</th>
                            <th>Leg</th>
                            <th>Spd</th>
                            {#if cols.icon}<th>Wx</th>{/if}
                            {#if cols.wind}<th>Wind / Gust (kt)</th>{/if}
                            {#if cols.waves}<th>Wind Wave | Swell</th>{/if}
                            {#if cols.wavePower}<th>Wave Pwr</th>{/if}
                            {#if cols.current}<th>Current (kt)</th>{/if}
                            {#if cols.tide}<th>Tide</th>{/if}
                            {#if cols.precip}<th>Precip / Snow</th>{/if}
                            {#if cols.vis}<th>Vis / Cloud</th>{/if}
                            {#if cols.pressure}<th>MSLP</th>{/if}
                            {#if cols.temp}<th>Air / SST</th>{/if}
                            {#if cols.astro}<th>Sunrise / Set</th>{/if}
                        </tr>
                    </thead>
                    <tbody>
                        {#each samples as s, idx}
                            <tr
                                class="{s.overLimit ? 'row-alert' : ''} {selectedRowIdx === idx ? 'row-selected' : ''}"
                                on:click={() => selectSampleRow(s, idx)}
                            >
                                <td>{formatEta(s.ts)}</td>
                                <td>L{s.legIndex + 1}</td>
                                <td>{s.speedKt}</td>
                                {#if cols.icon}<td>{s.wxIcon ?? '—'}</td>{/if}
                                {#if cols.wind}
                                    <td style="background: {windBgColor(s.windKtNum)};">
                                        {s.windKt ?? '—'} / {s.gustKt ?? '—'}
                                        {#if s.windDirDeg != null}
                                            <span class="dir-arrow" style="transform: rotate({s.windDirDeg}deg)">↓</span> {s.windDirDeg}°
                                        {/if}
                                    </td>
                                {/if}
                                {#if cols.waves}
                                    <td style="background: {waveBgColor(s.maxWaveNum)};">
                                        {s.windWaveM ?? '—'}m ({s.windWaveP ?? '—'}s)
                                        {#if s.windWaveDirDeg != null}
                                            <span class="dir-arrow" style="transform: rotate({s.windWaveDirDeg}deg)">↓</span>
                                        {/if}
                                        | {s.swellM ?? '—'}m ({s.swellP ?? '—'}s)
                                        {#if s.swellDirDeg != null}
                                            <span class="dir-arrow" style="transform: rotate({s.swellDirDeg}deg)">↓</span>
                                        {/if}
                                    </td>
                                {/if}
                                {#if cols.wavePower}<td>{s.wavePowerKw ?? '—'} kW/m</td>{/if}
                                {#if cols.current}
                                    <td style="background: {currentBgColor(s.currentKtNum, s.currentDirDeg, s.legBearing)};">
                                        {s.currentKt ?? 'N/A'}
                                        {#if s.currentDirDeg != null}
                                            <span class="dir-arrow" style="transform: rotate({s.currentDirDeg}deg)">↑</span> {s.currentDirDeg}°
                                        {/if}
                                    </td>
                                {/if}
                                {#if cols.tide}<td>{s.tideDisplay ?? 'N/A'}</td>{/if}
                                {#if cols.precip}<td>{s.precipMm ?? '—'}mm / {s.snowMm ?? '—'}mm</td>{/if}
                                {#if cols.vis}<td>{s.visKm ?? '—'} / {s.cloudPct ?? '—'}</td>{/if}
                                {#if cols.pressure}<td>{s.mslp ?? '—'} hPa</td>{/if}
                                {#if cols.temp}<td>{s.airTemp ?? '—'}° / {s.sst ?? '—'}°</td>{/if}
                                {#if cols.astro}<td>{s.sunrise ?? '—'}/{s.sunset ?? '—'} {s.moonIcon ?? ''}</td>{/if}
                            </tr>
                        {/each}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
{/if}

<script lang="ts">
    import { onDestroy, onMount } from 'svelte';
    import bcast from '@windy/broadcast';
    import { map } from '@windy/map';
    import store from '@windy/store';
    import { getPointForecastData } from '@windy/fetch';
    import config from './pluginConfig';
    import { StoreGuard } from './utils/storeGuard';

    const { name, title, version } = config;
    const STORAGE_KEY = 'exp_router_archives_v1';
    const POS_STORAGE_KEY = 'exp_router_pos_v1';
    const TIDE_KEY_STORAGE = 'exp_router_worldtides_key_v1';
    const TIDE_CACHE_KEY = 'exp_router_tide_cache_v1';
    const WORK_STATE_KEY = 'exp_router_working_state_v1';

    const MAX_ROUTE_SAMPLES = 20;
    const REQUEST_CONCURRENCY = 2;

    const storeGuard = new StoreGuard();
    const pointCache = new Map<string, any>();
    let activeJobId = 0;
    let activeAbort: AbortController | null = null;

    interface Waypoint {
        lat: number;
        lon: number;
        legSpeedKt: number;
    }

    interface LegInfo {
        distNm: number;
        bearing: number;
    }

    interface LegSummary {
        legIndex: number;
        distNm: number;
        startEta: string;
        endEta: string;
        maxWindKt: string;
        alerts: number;
    }

    interface SampleRow {
        lat: number;
        lon: number;
        ts: number;
        etaStr: string;
        legIndex: number;
        legBearing: number;
        speedKt: number;
        overLimit: boolean;
        wxIcon?: string;
        windKtNum?: number;
        maxWaveNum?: number;
        windKt?: string;
        gustKt?: string;
        windDirDeg?: number;
        windWaveM?: string;
        windWaveP?: string;
        windWaveDirDeg?: number;
        swellM?: string;
        swellP?: string;
        swellDirDeg?: number;
        wavePowerKw?: string;
        currentKtNum?: number;
        currentKt?: string;
        currentDirDeg?: number;
        tideDisplay?: string;
        precipMm?: string;
        snowMm?: string;
        visKm?: string;
        cloudPct?: string;
        mslp?: string;
        airTemp?: string;
        sst?: string;
        sunrise?: string;
        sunset?: string;
        moonIcon?: string;
    }

    interface RouteArchive {
        id: string;
        name: string;
        departureIso: string;
        waypoints: Waypoint[];
    }

    interface ShipFix {
        lat: number;
        lon: number;
        sogKt?: number;
    }

    interface TideCacheEntry {
        key: string;
        startMs: number;
        endMs: number;
        heights: Array<{ dt: number; height: number }>;
    }

    let waypoints: Waypoint[] = [];
    let legs: LegInfo[] = [];
    let totalDistanceNm = 0;
    let samples: SampleRow[] = [];
    let legSummaries: LegSummary[] = [];
    let selectedRowIdx = -1;

    let useLocalTime = false;
    let minimized = false;
    let routeEditorOpen = false;
    let popoutOpen = false;
    let guideOpen = false;
    let gpxDragOver = false;
    let plotting = false;
    let sampling = false;
    let sampleProgress = '';
    let sampleStatus = '';

    let defaultRouteSpeedKt = 10;
    let maxWaveLimitM = 2.0;
    let maxWindLimitKt = 20;

    let stepMinutes = 60;
    let pdfStepHours = 3;
    let selectedModel = 'auto';
    let tidePrecision: 'coarse' | 'accurate' = 'coarse';
    let baseDepartureMs = Date.now();
    let shiftHours = 0;
    let departureInputValue = msToInputString(baseDepartureMs, false);

    let widgetPos: { left: number; top: number } | null = null;
    let draggingWidget = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    let nmeaWsUrl = 'ws://localhost:8085';
    let nmeaConnected = false;
    let wsSocket: WebSocket | null = null;
    let shipPos: ShipFix | null = null;
    let worldTidesKey = '';

    let cols = {
        icon: true,
        wind: true,
        waves: true,
        wavePower: false,
        current: true,
        tide: false,
        precip: false,
        vis: true,
        pressure: false,
        temp: false,
        astro: false,
    };

    let pdfCols = {
        icon: true,
        wind: true,
        waves: true,
        wavePower: false,
        current: true,
        tide: false,
        precip: true,
        vis: true,
        pressure: true,
        temp: true,
        astro: true,
    };

    let archives: RouteArchive[] = [];
    let activeArchiveId = '';

    let markers: L.Marker[] = [];
    let polyline: L.Polyline | null = null;
    let vesselMarker: L.Marker | null = null;
    let liveShipMarker: L.Marker | null = null;

    function closePlugin() {
        bcast.emit('rqstClose', name);
    }

    function cancelSampling() {
        activeJobId++;
        if (activeAbort) {
            activeAbort.abort();
            activeAbort = null;
        }
        sampling = false;
        sampleProgress = '';
    }

    onMount(() => {
        storeGuard.capture();
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) archives = JSON.parse(raw);
            const posRaw = localStorage.getItem(POS_STORAGE_KEY);
            if (posRaw) widgetPos = JSON.parse(posRaw);
            const tKey = localStorage.getItem(TIDE_KEY_STORAGE);
            if (tKey) worldTidesKey = tKey;

            const wsRaw = localStorage.getItem(WORK_STATE_KEY);
            if (wsRaw) {
                const ws = JSON.parse(wsRaw);
                if (Array.isArray(ws.waypoints)) waypoints = ws.waypoints;
                if (typeof ws.defaultRouteSpeedKt === 'number') defaultRouteSpeedKt = ws.defaultRouteSpeedKt;
                if (typeof ws.baseDepartureMs === 'number') baseDepartureMs = ws.baseDepartureMs;
                if (typeof ws.shiftHours === 'number') shiftHours = ws.shiftHours;
                if (typeof ws.useLocalTime === 'boolean') useLocalTime = ws.useLocalTime;
                if (typeof ws.maxWaveLimitM === 'number') maxWaveLimitM = ws.maxWaveLimitM;
                if (typeof ws.maxWindLimitKt === 'number') maxWindLimitKt = ws.maxWindLimitKt;
                if (typeof ws.stepMinutes === 'number') stepMinutes = ws.stepMinutes;
                if (typeof ws.pdfStepHours === 'number') pdfStepHours = ws.pdfStepHours;
                if (typeof ws.selectedModel === 'string') selectedModel = ws.selectedModel;
                if (ws.tidePrecision === 'coarse' || ws.tidePrecision === 'accurate') tidePrecision = ws.tidePrecision;
                if (ws.cols) cols = { ...cols, ...ws.cols };
                if (ws.pdfCols) pdfCols = { ...pdfCols, ...ws.pdfCols };
                syncDepartureInputFromState();
                recalculateRoute();
            }
        } catch {
            archives = [];
        }
        map.on('click', onMapClick);
    });

    onDestroy(() => {
        cancelSampling();
        map.off('click', onMapClick);
        if (wsSocket) {
            wsSocket.close();
            wsSocket = null;
        }
        clearMapLayers();
        storeGuard.restore();
    });

    function applyDefaultSpeedToAllLegs() {
        const spd = Math.max(0.5, Number(defaultRouteSpeedKt) || 10);
        defaultRouteSpeedKt = spd;
        waypoints = waypoints.map((wp) => ({ ...wp, legSpeedKt: spd }));
        recalculateRoute();
    }

    function saveWorkingState() {
        try {
            localStorage.setItem(
                WORK_STATE_KEY,
                JSON.stringify({
                    waypoints,
                    defaultRouteSpeedKt,
                    baseDepartureMs,
                    shiftHours,
                    useLocalTime,
                    maxWaveLimitM,
                    maxWindLimitKt,
                    stepMinutes,
                    pdfStepHours,
                    selectedModel,
                    tidePrecision,
                    cols,
                    pdfCols,
                }),
            );
        } catch {}
    }

    function saveTideKey() {
        try {
            localStorage.setItem(TIDE_KEY_STORAGE, worldTidesKey.trim());
        } catch {}
    }

    function onGpxDragEnter(e: DragEvent) {
        e.preventDefault();
        gpxDragOver = true;
    }

    function onGpxDragOver(e: DragEvent) {
        e.preventDefault();
        gpxDragOver = true;
    }

    function onGpxDragLeave(e: DragEvent) {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        if (e.clientX <= rect.left || e.clientX >= rect.right || e.clientY <= rect.top || e.clientY >= rect.bottom) {
            gpxDragOver = false;
        }
    }

    function onGpxDrop(e: DragEvent) {
        e.preventDefault();
        gpxDragOver = false;
        const file = e.dataTransfer?.files?.[0];
        if (file && file.name.toLowerCase().endsWith('.gpx')) {
            loadGpxFile(file);
        }
    }

    function onHeaderPointerDown(e: PointerEvent) {
        const el = (e.currentTarget as HTMLElement).closest('.exp-viewer') as HTMLElement | null;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        draggingWidget = true;
        dragOffsetX = e.clientX - rect.left;
        dragOffsetY = e.clientY - rect.top;
    }

    function onPointerMove(e: PointerEvent) {
        if (!draggingWidget) return;
        const left = Math.max(8, Math.min(window.innerWidth - 360, e.clientX - dragOffsetX));
        const top = Math.max(8, Math.min(window.innerHeight - 100, e.clientY - dragOffsetY));
        widgetPos = { left, top };
    }

    function onPointerUp() {
        if (!draggingWidget) return;
        draggingWidget = false;
        if (widgetPos) {
            try {
                localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(widgetPos));
            } catch {}
        }
    }

    function resetWidgetPosition() {
        widgetPos = null;
        try {
            localStorage.removeItem(POS_STORAGE_KEY);
        } catch {}
    }

    function msToInputString(ms: number, local: boolean): string {
        const d = new Date(ms);
        if (local) {
            const yr = d.getFullYear();
            const mo = String(d.getMonth() + 1).padStart(2, '0');
            const da = String(d.getDate()).padStart(2, '0');
            const hr = String(d.getHours()).padStart(2, '0');
            const mn = String(d.getMinutes()).padStart(2, '0');
            return `${yr}-${mo}-${da}T${hr}:${mn}`;
        }
        return d.toISOString().slice(0, 16);
    }

    function inputStringToMs(val: string, local: boolean): number {
        if (!val) return Date.now();
        if (local) {
            const parsed = new Date(val).getTime();
            return Number.isNaN(parsed) ? Date.now() : parsed;
        }
        const isoUtc = val.endsWith('Z') ? val : `${val}:00Z`;
        const parsed = new Date(isoUtc).getTime();
        return Number.isNaN(parsed) ? new Date(val).getTime() : parsed;
    }

    function syncDepartureInputFromState() {
        const effectiveMs = baseDepartureMs + shiftHours * 3600 * 1000;
        departureInputValue = msToInputString(effectiveMs, useLocalTime);
    }

    function toggleTimeZoneMode() {
        useLocalTime = !useLocalTime;
        syncDepartureInputFromState();
        if (samples.length > 0) legSummaries = buildLegSummaries(samples);
        saveWorkingState();
    }

    function setDepartureNow() {
        baseDepartureMs = Date.now();
        shiftHours = 0;
        syncDepartureInputFromState();
        recalculateRoute();
    }

    function onDepartureInput(e: Event) {
        const raw = (e.currentTarget as HTMLInputElement).value;
        baseDepartureMs = inputStringToMs(raw, useLocalTime);
        shiftHours = 0;
        syncDepartureInputFromState();
        recalculateRoute();
    }

    function onShiftSlider() {
        syncDepartureInputFromState();
        saveWorkingState();
    }

    function onThresholdChange() {
        const limWave = Number(maxWaveLimitM) || 2.0;
        const limWind = Number(maxWindLimitKt) || 20;
        samples = samples.map((s) => ({
            ...s,
            overLimit:
                (s.windKtNum != null && s.windKtNum > limWind) ||
                (s.maxWaveNum != null && s.maxWaveNum > limWave),
        }));
        legSummaries = buildLegSummaries(samples);
        saveWorkingState();
    }

    function formatEta(ts?: number): string {
        if (!ts) return '—';
        const d = new Date(ts);
        if (useLocalTime) {
            const mo = String(d.getMonth() + 1).padStart(2, '0');
            const da = String(d.getDate()).padStart(2, '0');
            const hr = String(d.getHours()).padStart(2, '0');
            const mn = String(d.getMinutes()).padStart(2, '0');
            return `${mo}-${da} ${hr}:${mn}`;
        }
        return d.toISOString().slice(5, 16).replace('T', ' ');
    }

    function mapWeatherIcon(code?: number): string | undefined {
        if (code == null || Number.isNaN(code)) return undefined;
        if (code <= 2) return '☀️';
        if (code <= 4) return '⛅';
        if (code <= 6) return '☁️';
        if (code <= 12) return '🌧️';
        if (code <= 16) return '⛈️';
        if (code <= 22) return '🌧️';
        return '☁️';
    }

    function mapMoonIcon(phase?: number): string {
        if (phase == null || Number.isNaN(phase)) return '';
        const icons = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
        return icons[Math.abs(Math.round(phase)) % 8] || '';
    }

    function currentBgColor(kt?: number, currDirDeg?: number, legBearing?: number): string {
        if (kt == null || currDirDeg == null || legBearing == null) return 'transparent';
        const diffRad = ((currDirDeg - legBearing) * Math.PI) / 180;
        const align = Math.cos(diffRad);
        const alpha = Math.min(0.42, 0.14 + kt * 0.12);
        if (align > 0.25) return `rgba(34, 197, 94, ${alpha.toFixed(2)})`;
        if (align < -0.25) return `rgba(239, 68, 68, ${alpha.toFixed(2)})`;
        return 'rgba(100, 116, 139, 0.20)';
    }

    function parseNmeaCoord(val: string, hemi: string): number | null {
        if (!val || !hemi) return null;
        const dotIdx = val.indexOf('.');
        const degLen = dotIdx > 2 ? dotIdx - 2 : 2;
        const deg = parseFloat(val.slice(0, degLen));
        const min = parseFloat(val.slice(degLen));
        if (Number.isNaN(deg) || Number.isNaN(min)) return null;
        let dec = deg + min / 60;
        if (hemi === 'S' || hemi === 'W') dec = -dec;
        return dec;
    }

    function handleNmeaSentence(line: string) {
        const clean = line.trim().split('*')[0];
        if (!clean.startsWith('$')) return;
        const parts = clean.split(',');
        const talkerType = parts[0]?.slice(3);

        if (talkerType === 'RMC' && parts[2] === 'A') {
            const lat = parseNmeaCoord(parts[3], parts[4]);
            const lon = parseNmeaCoord(parts[5], parts[6]);
            const sog = parts[7] ? parseFloat(parts[7]) : undefined;
            if (lat != null && lon != null) {
                updateLiveShipFix(lat, lon, sog && !Number.isNaN(sog) ? sog : undefined);
            }
        } else if (talkerType === 'GGA') {
            const lat = parseNmeaCoord(parts[2], parts[3]);
            const lon = parseNmeaCoord(parts[4], parts[5]);
            if (lat != null && lon != null) {
                updateLiveShipFix(lat, lon, shipPos?.sogKt);
            }
        }
    }

    function updateLiveShipFix(lat: number, lon: number, sogKt?: number) {
        shipPos = { lat, lon, sogKt };
        if (liveShipMarker) {
            liveShipMarker.setLatLng([lat, lon]);
        } else {
            liveShipMarker = L.marker([lat, lon], {
                icon: L.divIcon({
                    className: 'exp-wp-dot-wrap',
                    html: '<div class="exp-live-ship-dot"></div>',
                    iconSize: [14, 14],
                    iconAnchor: [7, 7],
                }),
                interactive: false,
            }).addTo(map);
        }
    }

    function toggleNmeaWs() {
        if (nmeaConnected && wsSocket) {
            wsSocket.close();
            wsSocket = null;
            nmeaConnected = false;
            return;
        }
        try {
            const sock = new WebSocket(nmeaWsUrl);
            sock.onopen = () => (nmeaConnected = true);
            sock.onmessage = (ev) => String(ev.data || '').split(/\r?\n/).forEach(handleNmeaSentence);
            sock.onclose = () => (nmeaConnected = false);
            sock.onerror = () => (nmeaConnected = false);
            wsSocket = sock;
        } catch {
            nmeaConnected = false;
        }
    }

    function snapWp1ToShip() {
        if (!shipPos) return;
        const spd = Math.max(0.5, Number(defaultRouteSpeedKt) || 10);
        if (waypoints.length === 0) {
            waypoints = [{ lat: shipPos.lat, lon: shipPos.lon, legSpeedKt: spd }];
        } else {
            waypoints[0].lat = shipPos.lat;
            waypoints[0].lon = shipPos.lon;
        }
        recalculateRoute();
    }

    async function fetchOpenMeteoPoint(lat: number, lon: number, signal?: AbortSignal) {
        const key = `om:${lat.toFixed(2)},${lon.toFixed(2)}`;
        if (pointCache.has(key)) return pointCache.get(key);

        const marineUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=ocean_current_velocity,ocean_current_direction,wind_wave_height,wind_wave_direction,wind_wave_period&forecast_days=7&timezone=UTC`;
        const atmoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=visibility,cloud_cover&forecast_days=7&timezone=UTC`;
        const [mRes, aRes] = await Promise.all([
            fetch(marineUrl, { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
            fetch(atmoUrl, { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        const result = { marine: mRes?.hourly || null, atmo: aRes?.hourly || null };
        pointCache.set(key, result);
        return result;
    }

    function matchOpenMeteoIdx(timeArr: string[] | undefined, targetMs: number): { idx: number; diffMs: number } {
        if (!Array.isArray(timeArr) || timeArr.length === 0) return { idx: -1, diffMs: 0 };
        let bestIdx = 0;
        let bestDiff = Infinity;
        for (let i = 0; i < timeArr.length; i++) {
            const tMs = new Date(`${timeArr[i]}Z`).getTime();
            const diff = Math.abs(tMs - targetMs);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = i;
            }
        }
        return { idx: bestIdx, diffMs: bestDiff };
    }

    async function fetchWorldTidesHeights(
        lat: number,
        lon: number,
        startMs: number,
        endMs: number,
        signal?: AbortSignal,
    ): Promise<{ heights: Array<{ dt: number; height: number }> | null; note: string }> {
        const key = worldTidesKey.trim();
        if (!key) return { heights: null, note: '' };

        const stepDeg = tidePrecision === 'coarse' ? 2.0 : 0.1;
        const cellLat = (Math.round(lat / stepDeg) * stepDeg).toFixed(1);
        const cellLon = (Math.round(lon / stepDeg) * stepDeg).toFixed(1);
        const cacheKey = `${tidePrecision}:${cellLat}:${cellLon}`;

        try {
            const rawCache = localStorage.getItem(TIDE_CACHE_KEY);
            if (rawCache) {
                const entries: TideCacheEntry[] = JSON.parse(rawCache);
                const hit = entries.find(
                    (c) => c.key === cacheKey && startMs >= c.startMs && endMs <= c.endMs,
                );
                if (hit) {
                    return { heights: hit.heights, note: `Tide: cached 7d (${tidePrecision})` };
                }
            }
        } catch {}

        const startIsoDate = new Date(startMs).toISOString().slice(0, 10);
        const url = `https://www.worldtides.info/api/v3?heights&datum=MSL&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&date=${startIsoDate}&days=7&key=${encodeURIComponent(key)}`;
        try {
            const resp = await fetch(url, { signal });
            const json = await resp.json().catch(() => null);
            const heights: Array<{ dt: number; height: number }> | null = Array.isArray(json?.heights) ? json.heights : null;
            if (heights && heights.length > 0) {
                const entry: TideCacheEntry = {
                    key: cacheKey,
                    startMs,
                    endMs: startMs + 7 * 24 * 3600 * 1000,
                    heights,
                };
                try {
                    const existing: TideCacheEntry[] = JSON.parse(localStorage.getItem(TIDE_CACHE_KEY) || '[]');
                    const updated = [entry, ...existing.filter((e) => e.key !== cacheKey)].slice(0, 8);
                    localStorage.setItem(TIDE_CACHE_KEY, JSON.stringify(updated));
                } catch {}
                return { heights, note: `Tide: live fetch (${tidePrecision})` };
            }
            return { heights: null, note: 'Tide: N/A' };
        } catch {
            return { heights: null, note: 'Tide: error' };
        }
    }

    function matchTideWithTrend(heights: Array<{ dt: number; height: number }> | null, targetMs: number): string | undefined {
        if (!heights || heights.length === 0) return undefined;
        let bestIdx = 0;
        let bestDiff = Infinity;
        heights.forEach((h, i) => {
            const hMs = h.dt < 1e12 ? h.dt * 1000 : h.dt;
            const diff = Math.abs(hMs - targetMs);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = i;
            }
        });
        const best = heights[bestIdx];
        if (!best || bestDiff > 2 * 3600 * 1000 || best.height == null || Number.isNaN(best.height)) return undefined;

        const prev = heights[Math.max(0, bestIdx - 1)];
        const next = heights[Math.min(heights.length - 1, bestIdx + 1)];
        let trend = '';
        if (next && prev && next !== prev && !Number.isNaN(next.height) && !Number.isNaN(prev.height)) {
            trend = next.height - prev.height >= 0 ? ' ↑' : ' ↓';
        }
        const hVal = Number(best.height);
        return `${hVal >= 0 ? '+' : ''}${hVal.toFixed(2)}m${trend}`;
    }

    function printPassagePdf() {
        const tzLabel = useLocalTime ? 'LOC' : 'UTC';
        const filtered = samples.filter((_, i) => i % pdfStepHours === 0 || i === samples.length - 1);
        const headers = [
            `<th>ETA (${tzLabel})</th>`,
            '<th>Leg</th>',
            '<th>Spd</th>',
            pdfCols.icon ? '<th>Wx</th>' : '',
            pdfCols.wind ? '<th>Wind / Gust</th>' : '',
            pdfCols.waves ? '<th>Wind Wave | Swell</th>' : '',
            pdfCols.wavePower ? '<th>Wave Pwr</th>' : '',
            pdfCols.current ? '<th>Current</th>' : '',
            pdfCols.tide ? '<th>Tide</th>' : '',
            pdfCols.precip ? '<th>Precip</th>' : '',
            pdfCols.vis ? '<th>Vis / Cloud</th>' : '',
            pdfCols.pressure ? '<th>MSLP</th>' : '',
            pdfCols.temp ? '<th>Air / SST</th>' : '',
            pdfCols.astro ? '<th>Sunrise / Set</th>' : '',
        ].join('');

        const rowsHtml = filtered
            .map(
                (s) => `<tr style="${s.overLimit ? 'outline:2px solid #dc2626;' : ''}">
                    <td>${formatEta(s.ts)}</td>
                    <td>L${s.legIndex + 1}</td>
                    <td>${s.speedKt} kt</td>
                    ${pdfCols.icon ? `<td>${s.wxIcon ?? '—'}</td>` : ''}
                    ${pdfCols.wind ? `<td style="background:${windBgColor(s.windKtNum)};">${s.windKt ?? '—'} / ${s.gustKt ?? '—'} kt (${s.windDirDeg ?? '—'}°)</td>` : ''}
                    ${pdfCols.waves ? `<td style="background:${waveBgColor(s.maxWaveNum)};">${s.windWaveM ?? '—'}m | ${s.swellM ?? '—'}m (${s.swellP ?? '—'}s)</td>` : ''}
                    ${pdfCols.wavePower ? `<td>${s.wavePowerKw ?? '—'} kW/m</td>` : ''}
                    ${pdfCols.current ? `<td style="background:${currentBgColor(s.currentKtNum, s.currentDirDeg, s.legBearing)};">${s.currentKt ?? 'N/A'} kt</td>` : ''}
                    ${pdfCols.tide ? `<td>${s.tideDisplay ?? 'N/A'}</td>` : ''}
                    ${pdfCols.precip ? `<td>${s.precipMm ?? '—'}mm</td>` : ''}
                    ${pdfCols.vis ? `<td>${s.visKm ?? '—'} / ${s.cloudPct ?? '—'}</td>` : ''}
                    ${pdfCols.pressure ? `<td>${s.mslp ?? '—'} hPa</td>` : ''}
                    ${pdfCols.temp ? `<td>${s.airTemp ?? '—'}° / ${s.sst ?? '—'}°</td>` : ''}
                    ${pdfCols.astro ? `<td>${s.sunrise ?? '—'}/${s.sunset ?? '—'} ${s.moonIcon ?? ''}</td>` : ''}
                </tr>`,
            )
            .join('');

        const win = window.open('', '_blank', 'width=1024,height=720');
        if (!win) return;
        win.document.write(`<!doctype html><html><head><title>${title}</title>
            <style>
                body { font-family: -apple-system, sans-serif; padding: 20px; color: #111; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                h1 { font-size: 18px; margin: 0 0 6px; }
                table { width: 100%; border-collapse: collapse; margin-top: 12px; font-variant-numeric: tabular-nums; }
                th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
                th { background: #f1f5f9; }
            </style></head><body>
            <h1>${title} — Passage Forecast</h1>
            <div><strong>Departure (${tzLabel}):</strong> ${departureInputValue} · <strong>Distance:</strong> ${totalDistanceNm.toFixed(1)} NM · <strong>Limits:</strong> ${maxWaveLimitM}m / ${maxWindLimitKt}kt · <strong>Interval:</strong> ${pdfStepHours}h</div>
            <table><thead><tr>${headers}</tr></thead><tbody>${rowsHtml}</tbody></table>
            <script>window.onload = () => { window.print(); };<\/script>
            </body></html>`);
        win.document.close();
    }

    function distToSegmentDeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
        const dx = x2 - x1;
        const dy = y2 - y1;
        if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function onMapClick(e: L.LeafletMouseEvent) {
        if (!plotting) return;
        const fallbackSpd = Math.max(0.5, Number(defaultRouteSpeedKt) || 10);
        const newWp: Waypoint = { lat: e.latlng.lat, lon: e.latlng.lng, legSpeedKt: fallbackSpd };

        if (waypoints.length >= 2) {
            let bestIdx = -1;
            let bestDist = Infinity;
            const clickPt = map.latLngToContainerPoint(e.latlng);
            for (let i = 0; i < waypoints.length - 1; i++) {
                const p1 = map.latLngToContainerPoint([waypoints[i].lat, waypoints[i].lon]);
                const p2 = map.latLngToContainerPoint([waypoints[i + 1].lat, waypoints[i + 1].lon]);
                const d = distToSegmentDeg(clickPt.x, clickPt.y, p1.x, p1.y, p2.x, p2.y);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            if (bestIdx >= 0 && bestDist < 18) {
                newWp.legSpeedKt = waypoints[bestIdx].legSpeedKt;
                waypoints = [
                    ...waypoints.slice(0, bestIdx + 1),
                    newWp,
                    ...waypoints.slice(bestIdx + 1),
                ];
                recalculateRoute();
                return;
            }
        }

        waypoints = [...waypoints, newWp];
        recalculateRoute();
    }

    function insertMidWaypoint(i: number) {
        const a = waypoints[i];
        const b = waypoints[i + 1];
        if (!a || !b) return;
        const mid: Waypoint = {
            lat: (a.lat + b.lat) / 2,
            lon: (a.lon + b.lon) / 2,
            legSpeedKt: a.legSpeedKt,
        };
        waypoints = [...waypoints.slice(0, i + 1), mid, ...waypoints.slice(i + 1)];
        recalculateRoute();
    }

    function clearMapLayers() {
        markers.forEach((m) => map.removeLayer(m));
        markers = [];
        if (polyline) {
            map.removeLayer(polyline);
            polyline = null;
        }
        if (vesselMarker) {
            map.removeLayer(vesselMarker);
            vesselMarker = null;
        }
        if (liveShipMarker) {
            map.removeLayer(liveShipMarker);
            liveShipMarker = null;
        }
    }

    function createDotIcon() {
        return L.divIcon({
            className: 'exp-wp-dot-wrap',
            html: '<div class="exp-wp-dot"></div>',
            iconSize: [12, 12],
            iconAnchor: [6, 6],
        });
    }

    function createVesselIcon() {
        return L.divIcon({
            className: 'exp-wp-dot-wrap',
            html: '<div class="exp-vessel-dot"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
        });
    }

    function selectSampleRow(s: SampleRow, idx: number) {
        if (!s) return;
        selectedRowIdx = idx;
        if (vesselMarker) {
            vesselMarker.setLatLng([s.lat, s.lon]);
        } else {
            vesselMarker = L.marker([s.lat, s.lon], {
                icon: createVesselIcon(),
                interactive: false,
            }).addTo(map);
        }
        const colEl = document.getElementById(`exp-col-${idx}`);
        if (colEl) {
            colEl.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        }
        try {
            if (store && typeof (store as any).set === 'function') {
                (store as any).set('timestamp', s.ts);
            } else if (typeof (window as any)?.W?.store?.set === 'function') {
                (window as any).W.store.set('timestamp', s.ts);
            }
        } catch {}
    }

    function redrawMap() {
        const savedShip = shipPos;
        clearMapLayers();
        if (savedShip) updateLiveShipFix(savedShip.lat, savedShip.lon, savedShip.sogKt);
        if (waypoints.length === 0) return;

        waypoints.forEach((wp, idx) => {
            const marker = L.marker([wp.lat, wp.lon], {
                draggable: true,
                icon: createDotIcon(),
            }).addTo(map);
            marker.bindTooltip(`${idx + 1}`, {
                permanent: true,
                direction: 'top',
                offset: [0, -5],
                className: 'exp-wp-label',
            });
            marker.on('dragend', () => {
                const pos = marker.getLatLng();
                waypoints[idx].lat = pos.lat;
                waypoints[idx].lon = pos.lng;
                recalculateRoute();
            });
            marker.on('contextmenu', (ev: L.LeafletMouseEvent) => {
                L.DomEvent.stopPropagation(ev);
                removeWaypoint(idx);
            });
            markers.push(marker);
        });

        polyline = L.polyline(
            waypoints.map((w) => [w.lat, w.lon] as [number, number]),
            { color: '#f59e0b', weight: 3 },
        ).addTo(map);
    }

    function haversineNm(lat1: number, lon1: number, lat2: number, lon2: number): { distNm: number; bearing: number } {
        const R_NM = 3440.065;
        const toRad = (d: number) => (d * Math.PI) / 180;
        const toDeg = (r: number) => (r * 180) / Math.PI;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
        const distNm = 2 * R_NM * Math.asin(Math.sqrt(a));

        const y = Math.sin(dLon) * Math.cos(toRad(lat2));
        const x =
            Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
            Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
        const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
        return { distNm, bearing };
    }

    function recalculateRoute() {
        legs = [];
        totalDistanceNm = 0;
        for (let i = 0; i < waypoints.length - 1; i++) {
            const leg = haversineNm(waypoints[i].lat, waypoints[i].lon, waypoints[i + 1].lat, waypoints[i + 1].lon);
            legs.push(leg);
            totalDistanceNm += leg.distNm;
        }
        redrawMap();
        saveWorkingState();
    }

    function removeWaypoint(i: number) {
        waypoints = waypoints.filter((_, idx) => idx !== i);
        recalculateRoute();
    }

    function clearRoute() {
        cancelSampling();
        activeArchiveId = '';
        waypoints = [];
        legs = [];
        samples = [];
        legSummaries = [];
        selectedRowIdx = -1;
        sampleStatus = '';
        totalDistanceNm = 0;
        redrawMap();
        saveWorkingState();
    }

    function formatDdm(val: number, isLat: boolean): string {
        const hemi = isLat ? (val >= 0 ? 'N' : 'S') : val >= 0 ? 'E' : 'W';
        const abs = Math.abs(val);
        const deg = Math.floor(abs);
        const min = ((abs - deg) * 60).toFixed(3);
        return `${deg}° ${min}' ${hemi}`;
    }

    function parseDdm(input: string): number | null {
        const m = input.trim().match(/^(\d+)[°\s]+([\d.]+)['\s]*([NSEW])$/i);
        if (!m) return null;
        const deg = parseFloat(m[1]);
        const min = parseFloat(m[2]);
        const hemi = m[3].toUpperCase();
        if (Number.isNaN(deg) || Number.isNaN(min)) return null;
        let dec = deg + min / 60;
        if (hemi === 'S' || hemi === 'W') dec = -dec;
        return dec;
    }

    function updateWpCoord(i: number, axis: 'lat' | 'lon', raw: string) {
        const parsed = parseDdm(raw);
        if (parsed === null) return;
        waypoints[i][axis] = parsed;
        recalculateRoute();
    }

    function getActiveModel(): string {
        if (selectedModel !== 'auto') return selectedModel;
        try {
            const fromStore = store && typeof (store as any).get === 'function' ? (store as any).get('product') : undefined;
            if (typeof fromStore === 'string' && fromStore.length > 0 && fromStore !== 'icon') return fromStore;
        } catch {}
        const winStore = (window as any)?.W?.store;
        if (typeof winStore?.get === 'function') {
            const m = winStore.get('product');
            if (typeof m === 'string' && m.length > 0 && m !== 'icon') return m;
        }
        return 'ecmwf';
    }

    function windBgColor(kt?: number): string {
        if (kt == null) return 'transparent';
        if (kt < 10) return 'rgba(56, 189, 248, 0.20)';
        if (kt < 18) return 'rgba(34, 197, 94, 0.24)';
        if (kt < 25) return 'rgba(234, 179, 8, 0.30)';
        if (kt < 34) return 'rgba(249, 115, 22, 0.36)';
        return 'rgba(220, 38, 38, 0.44)';
    }

    function waveBgColor(m?: number): string {
        if (m == null) return 'transparent';
        if (m < 1.0) return 'rgba(56, 189, 248, 0.20)';
        if (m < 2.0) return 'rgba(34, 197, 94, 0.24)';
        if (m < 3.0) return 'rgba(234, 179, 8, 0.30)';
        if (m < 4.5) return 'rgba(249, 115, 22, 0.36)';
        return 'rgba(220, 38, 38, 0.44)';
    }

    async function fetchWindyCached(model: string, lat: number, lon: number, timeoutMs = 4500): Promise<any> {
        const key = `w:${model}:${lat.toFixed(2)},${lon.toFixed(2)}`;
        if (pointCache.has(key)) return pointCache.get(key);

        const res = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
            Promise.resolve()
                .then(() => getPointForecastData(model as any, { lat, lon }))
                .then((r) => {
                    clearTimeout(timer);
                    resolve(r);
                })
                .catch((err) => {
                    clearTimeout(timer);
                    reject(err);
                });
        });

        pointCache.set(key, res);
        return res;
    }

    function pickArray(obj: any, keys: string[]): number[] | undefined {
        if (!obj) return undefined;
        for (const k of keys) {
            if (Array.isArray(obj[k])) return obj[k];
        }
        return undefined;
    }

    function findClosestIdx(tsArr: number[] | undefined, targetMs: number): { idx: number; diffMs: number } {
        if (!Array.isArray(tsArr) || tsArr.length === 0) return { idx: -1, diffMs: 0 };
        let bestIdx = 0;
        let bestDiff = Infinity;
        tsArr.forEach((rawT: number, k: number) => {
            const tsMs = rawT < 1e12 ? rawT * 1000 : rawT;
            const diff = Math.abs(tsMs - targetMs);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = k;
            }
        });
        return { idx: bestIdx, diffMs: bestDiff };
    }

    function buildLegSummaries(rows: SampleRow[]): LegSummary[] {
        const mapByLeg = new Map<number, SampleRow[]>();
        rows.forEach((r) => {
            const arr = mapByLeg.get(r.legIndex) || [];
            arr.push(r);
            mapByLeg.set(r.legIndex, arr);
        });

        const list: LegSummary[] = [];
        for (let i = 0; i < legs.length; i++) {
            const rList = mapByLeg.get(i) || [];
            const maxW = rList.reduce((acc, item) => Math.max(acc, item.windKtNum ?? 0), 0);
            list.push({
                legIndex: i,
                distNm: legs[i].distNm,
                startEta: formatEta(rList[0]?.ts),
                endEta: formatEta(rList[rList.length - 1]?.ts),
                maxWindKt: maxW > 0 ? maxW.toFixed(1) : '—',
                alerts: rList.filter((item) => item.overLimit).length,
            });
        }
        return list;
    }

    function downsampleTasks<T>(allTasks: T[], maxCount: number): T[] {
        if (allTasks.length <= maxCount) return allTasks;
        const sampled: T[] = [];
        const step = (allTasks.length - 1) / (maxCount - 1);
        for (let i = 0; i < maxCount; i++) {
            sampled.push(allTasks[Math.round(i * step)]);
        }
        return sampled;
    }

    async function sampleWeatherAlongRoute() {
        if (waypoints.length < 2) {
            sampleStatus = 'Plot at least 2 waypoints first.';
            return;
        }
        if (legs.length === 0) recalculateRoute();

        cancelSampling();
        const jobId = activeJobId;
        const controller = new AbortController();
        activeAbort = controller;
        const { signal } = controller;

        sampling = true;
        sampleProgress = '0%';
        sampleStatus = 'Calculating passage forecast...';
        samples = [];
        legSummaries = [];
        selectedRowIdx = -1;
        routeEditorOpen = false;

        try {
            const model = getActiveModel();
            const waveModel = model === 'gfs' ? 'gfsWaves' : 'ecmwfWaves';
            const limWave = Number(maxWaveLimitM) || 2.0;
            const limWind = Number(maxWindLimitKt) || 20;
            const fallbackSpd = Math.max(0.5, Number(defaultRouteSpeedKt) || 10);
            const startMs = baseDepartureMs + shiftHours * 3600 * 1000;
            let currentMs = startMs;
            const stepMs = stepMinutes * 60 * 1000;

            interface PendingSample {
                lat: number;
                lon: number;
                ts: number;
                legIndex: number;
                legBearing: number;
                speedKt: number;
            }

            const rawTasks: PendingSample[] = [];
            for (let i = 0; i < waypoints.length - 1; i++) {
                const wpA = waypoints[i];
                const wpB = waypoints[i + 1];
                const speed = Math.max(0.5, Number(wpA.legSpeedKt) || fallbackSpd);
                const legHours = (legs[i]?.distNm ?? 0) / speed;
                const legBearing = legs[i]?.bearing ?? 0;
                const legMs = Math.max(stepMs, legHours * 3600 * 1000);
                const steps = Math.min(240, Math.max(1, Math.ceil(legMs / stepMs)));

                for (let s = 0; s < steps; s++) {
                    const frac = steps === 1 ? 0 : s / steps;
                    rawTasks.push({
                        lat: wpA.lat + (wpB.lat - wpA.lat) * frac,
                        lon: wpA.lon + (wpB.lon - wpA.lon) * frac,
                        ts: currentMs + s * stepMs,
                        legIndex: i,
                        legBearing,
                        speedKt: speed,
                    });
                }
                currentMs += legMs;
            }

            const tasks = downsampleTasks(rawTasks, MAX_ROUTE_SAMPLES);

            let tideHeights: Array<{ dt: number; height: number }> | null = null;
            let tideNote = '';
            if (cols.tide && worldTidesKey.trim() && tasks.length > 0) {
                const midTask = tasks[Math.floor(tasks.length / 2)];
                const tRes = await fetchWorldTidesHeights(midTask.lat, midTask.lon, startMs, currentMs, signal);
                if (signal.aborted || jobId !== activeJobId) return;
                tideHeights = tRes.heights;
                tideNote = tRes.note ? ` · ${tRes.note}` : '';
            }

            const out: SampleRow[] = new Array(tasks.length);
            let completed = 0;
            let lastErr = '';
            let modelLabel = model;
            let maxNearestDiffMs = 0;

            for (let start = 0; start < tasks.length; start += REQUEST_CONCURRENCY) {
                if (signal.aborted || jobId !== activeJobId) return;

                const batch = tasks.slice(start, start + REQUEST_CONCURRENCY);
                await Promise.all(
                    batch.map(async (t, offset) => {
                        if (signal.aborted || jobId !== activeJobId) return;

                        const idxTask = start + offset;
                        const row: SampleRow = {
                            lat: t.lat,
                            lon: t.lon,
                            ts: t.ts,
                            etaStr: new Date(t.ts).toISOString().slice(5, 16).replace('T', ' '),
                            legIndex: t.legIndex,
                            legBearing: t.legBearing,
                            speedKt: t.speedKt,
                            overLimit: false,
                        };

                        try {
                            const [atmoRes, waveRes, omRes] = await Promise.all([
                                fetchWindyCached(model, t.lat, t.lon),
                                fetchWindyCached(waveModel, t.lat, t.lon).catch(() => null),
                                fetchOpenMeteoPoint(t.lat, t.lon, signal).catch(() => null),
                            ]);

                            if (signal.aborted || jobId !== activeJobId) return;

                            const payload = atmoRes?.data;
                            const series = payload?.data;
                            const header = payload?.header;
                            const celestial = payload?.celestial;
                            if (header?.model) modelLabel = String(header.model);

                            if (celestial?.sunrise) row.sunrise = String(celestial.sunrise);
                            if (celestial?.sunset) row.sunset = String(celestial.sunset);

                            const { idx: bestIdx, diffMs: atmoDiffMs } = findClosestIdx(series?.ts, t.ts);
                            if (bestIdx >= 0) {
                                maxNearestDiffMs = Math.max(maxNearestDiffMs, atmoDiffMs);
                                const msToKt = (v: number | undefined) =>
                                    v != null && !Number.isNaN(v) ? (Number(v) * 1.94384).toFixed(1) : undefined;

                                const windArr = pickArray(series, ['wind', 'windSpeed']);
                                const windDirArr = pickArray(series, ['windDir', 'windDirection']);
                                const gustArr = pickArray(series, ['windGust', 'gust']);
                                const precipArr = pickArray(series, ['precipAmount', 'precip', 'rain']);
                                const snowArr = pickArray(series, ['precipSnowAmount', 'snow']);
                                const pressArr = pickArray(series, ['pressure', 'mslp']);
                                const tempArr = pickArray(series, ['temperature', 'temp']);
                                const iconArr = pickArray(series, ['icon']);
                                const moonArr = pickArray(series, ['moonPhase']);

                                row.wxIcon = mapWeatherIcon(iconArr?.[bestIdx]);
                                row.moonIcon = mapMoonIcon(moonArr?.[bestIdx]);

                                const windMs = windArr?.[bestIdx];
                                const windKtNum =
                                    windMs != null && !Number.isNaN(windMs) ? Number(windMs) * 1.94384 : undefined;
                                row.windKtNum = windKtNum;
                                row.windKt = windKtNum != null ? windKtNum.toFixed(1) : undefined;
                                row.gustKt = msToKt(gustArr?.[bestIdx]);
                                row.windDirDeg =
                                    windDirArr?.[bestIdx] != null && !Number.isNaN(windDirArr[bestIdx])
                                        ? Math.round(Number(windDirArr[bestIdx]))
                                        : undefined;

                                row.precipMm =
                                    precipArr?.[bestIdx] != null ? Number(precipArr[bestIdx]).toFixed(1) : undefined;
                                row.snowMm =
                                    snowArr?.[bestIdx] != null ? Number(snowArr[bestIdx]).toFixed(1) : undefined;
                                row.mslp =
                                    pressArr?.[bestIdx] != null
                                        ? (Number(pressArr[bestIdx]) / 100).toFixed(0)
                                        : undefined;
                                row.airTemp =
                                    tempArr?.[bestIdx] != null
                                        ? (Number(tempArr[bestIdx]) - 273.15).toFixed(1)
                                        : undefined;
                                row.sst =
                                    header?.sst != null && !Number.isNaN(header.sst)
                                        ? (Number(header.sst) - 273.15).toFixed(1)
                                        : undefined;
                            }

                            // Windy Wave Model: Swell1 + Total Waves + Wave Power
                            const wSeries = waveRes?.data?.data;
                            const { idx: wIdx, diffMs: waveDiffMs } = findClosestIdx(wSeries?.ts, t.ts);
                            let overallWaveNum = 0;

                            if (wIdx >= 0) {
                                maxNearestDiffMs = Math.max(maxNearestDiffMs, waveDiffMs);
                                const swellArr = pickArray(wSeries, ['swell1', 'swell']);
                                const swellPArr = pickArray(wSeries, ['swell1Period', 'swellPeriod']);
                                const swellDirArr = pickArray(wSeries, ['swell1Dir', 'swellDir']);
                                const totalWaveArr = pickArray(wSeries, ['waves']);
                                const wavePowerArr = pickArray(wSeries, ['wavesPower']);

                                if (totalWaveArr?.[wIdx] != null && !Number.isNaN(totalWaveArr[wIdx])) {
                                    overallWaveNum = Number(totalWaveArr[wIdx]);
                                }
                                row.swellM =
                                    swellArr?.[wIdx] != null ? Number(swellArr[wIdx]).toFixed(1) : undefined;
                                row.swellP =
                                    swellPArr?.[wIdx] != null ? Number(swellPArr[wIdx]).toFixed(0) : undefined;
                                row.swellDirDeg =
                                    swellDirArr?.[wIdx] != null && !Number.isNaN(swellDirArr[wIdx])
                                        ? Math.round(Number(swellDirArr[wIdx]))
                                        : undefined;

                                if (wavePowerArr?.[wIdx] != null && !Number.isNaN(wavePowerArr[wIdx])) {
                                    row.wavePowerKw = Number(wavePowerArr[wIdx]).toFixed(1);
                                }
                            }

                            // Open-Meteo Marine: Currents + True Wind Waves (separated from total sea)
                            const omMarine = omRes?.marine;
                            const { idx: omMIdx, diffMs: omMarineDiffMs } = matchOpenMeteoIdx(omMarine?.time, t.ts);
                            if (omMIdx >= 0) {
                                maxNearestDiffMs = Math.max(maxNearestDiffMs, omMarineDiffMs);
                                const cVelKmh = omMarine?.ocean_current_velocity?.[omMIdx];
                                const cDir = omMarine?.ocean_current_direction?.[omMIdx];
                                if (cVelKmh != null && !Number.isNaN(cVelKmh)) {
                                    const ktNum = Number(cVelKmh) * 0.539957;
                                    row.currentKtNum = ktNum;
                                    row.currentKt = ktNum.toFixed(1);
                                }
                                if (cDir != null && !Number.isNaN(cDir)) {
                                    row.currentDirDeg = Math.round(Number(cDir));
                                }

                                const wwH = omMarine?.wind_wave_height?.[omMIdx];
                                const wwP = omMarine?.wind_wave_period?.[omMIdx];
                                const wwD = omMarine?.wind_wave_direction?.[omMIdx];
                                if (wwH != null && !Number.isNaN(wwH)) row.windWaveM = Number(wwH).toFixed(1);
                                if (wwP != null && !Number.isNaN(wwP)) row.windWaveP = Number(wwP).toFixed(0);
                                if (wwD != null && !Number.isNaN(wwD)) row.windWaveDirDeg = Math.round(Number(wwD));
                            }

                            // Fallback wave power calculation if Windy wavesPower wasn't provided
                            if (!row.wavePowerKw) {
                                const wwM = parseFloat(row.windWaveM || '0') || 0;
                                const swM = parseFloat(row.swellM || '0') || 0;
                                const hSig = swM >= wwM ? swM : wwM;
                                const tPer = swM >= wwM ? parseFloat(row.swellP || '0') || 0 : parseFloat(row.windWaveP || '0') || 0;
                                if (hSig > 0 && tPer > 0) {
                                    row.wavePowerKw = (0.49 * hSig * hSig * tPer).toFixed(1);
                                }
                            }

                            const omAtmo = omRes?.atmo;
                            const { idx: omAIdx, diffMs: omAtmoDiffMs } = matchOpenMeteoIdx(omAtmo?.time, t.ts);
                            if (omAIdx >= 0) {
                                maxNearestDiffMs = Math.max(maxNearestDiffMs, omAtmoDiffMs);
                                const visM = omAtmo?.visibility?.[omAIdx];
                                const cld = omAtmo?.cloud_cover?.[omAIdx];
                                if (visM != null && !Number.isNaN(visM)) {
                                    row.visKm = `${(Number(visM) / 1000).toFixed(1)}km`;
                                }
                                if (cld != null && !Number.isNaN(cld)) {
                                    row.cloudPct = `${Math.round(Number(cld))}%`;
                                }
                            }

                            row.tideDisplay = matchTideWithTrend(tideHeights, t.ts);

                            const maxWave = Math.max(
                                parseFloat(row.windWaveM || '0') || 0,
                                parseFloat(row.swellM || '0') || 0,
                                overallWaveNum,
                            );
                            row.maxWaveNum = maxWave > 0 ? maxWave : undefined;
                            if (
                                (row.windKtNum != null && row.windKtNum > limWind) ||
                                maxWave > limWave
                            ) {
                                row.overLimit = true;
                            }
                        } catch (err: any) {
                            if (signal.aborted || jobId !== activeJobId) return;
                            lastErr = err?.message || String(err);
                        }

                        out[idxTask] = row;
                        completed += 1;
                        sampleProgress = `${Math.round((completed / tasks.length) * 100)}%`;
                    }),
                );
            }

            if (signal.aborted || jobId !== activeJobId) return;

            samples = out.filter(Boolean);
            legSummaries = buildLegSummaries(samples);
            if (samples.length > 0) selectSampleRow(samples[0], 0);
            const nearestMin = Math.round(maxNearestDiffMs / 60000);
            const nnLabel = `nearest ≤${nearestMin}m`;
            sampleStatus = lastErr
                ? `${samples.length} pts (${modelLabel} + ${waveModel} + Open-Meteo, ${nnLabel}${tideNote}) — ${lastErr}`
                : `${samples.length} pts (${modelLabel} + ${waveModel} + Open-Meteo, ${nnLabel}${tideNote})`;
        } catch (err: any) {
            if (!signal.aborted && jobId === activeJobId) {
                sampleStatus = `Error: ${err?.message || String(err)}`;
            }
        } finally {
            if (jobId === activeJobId) {
                sampling = false;
                sampleProgress = '';
            }
        }
    }

    function saveCurrentArchive() {
        const defaultName = archives.find((a) => a.id === activeArchiveId)?.name || 'Option A - Direct';
        const rawName = prompt('Name this route option (exact same name overwrites):', defaultName);
        if (!rawName) return;
        const archiveName = rawName.trim();
        if (!archiveName) return;

        const payload: RouteArchive = {
            id: String(Date.now()),
            name: archiveName,
            departureIso: msToInputString(baseDepartureMs + shiftHours * 3600 * 1000, false),
            waypoints: JSON.parse(JSON.stringify(waypoints)),
        };

        const existingIdx = archives.findIndex((a) => a.name === archiveName);
        if (existingIdx >= 0) {
            payload.id = archives[existingIdx].id;
            archives = archives.map((item, idx) => (idx === existingIdx ? payload : item));
        } else {
            archives = [...archives, payload];
        }
        activeArchiveId = payload.id;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(archives));
    }

    function deleteSelectedArchive() {
        if (!activeArchiveId) return;
        archives = archives.filter((a) => a.id !== activeArchiveId);
        activeArchiveId = '';
        localStorage.setItem(STORAGE_KEY, JSON.stringify(archives));
    }

    function loadSelectedArchive() {
        const found = archives.find((a) => a.id === activeArchiveId);
        if (!found) return;
        baseDepartureMs = inputStringToMs(found.departureIso, false);
        shiftHours = 0;
        syncDepartureInputFromState();
        waypoints = JSON.parse(JSON.stringify(found.waypoints));
        recalculateRoute();
    }

    function exportArchiveJson() {
        const blob = new Blob([JSON.stringify(archives, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'windy_route_archives.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    function exportGpx() {
        const rtepts = waypoints
            .map((w, i) => `    <rtept lat="${w.lat.toFixed(6)}" lon="${w.lon.toFixed(6)}"><name>WP${i + 1}</name></rtept>`)
            .join('\n');
        const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="MarinePassagePlanner">\n  <rte>\n    <name>Marine_Passage</name>\n${rtepts}\n  </rte>\n</gpx>`;
        const blob = new Blob([gpx], { type: 'application/gpx+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'marine_passage.gpx';
        a.click();
        URL.revokeObjectURL(url);
    }

    function loadGpxFile(file: File) {
        const fallbackSpd = Math.max(0.5, Number(defaultRouteSpeedKt) || 10);
        const reader = new FileReader();
        reader.onload = () => {
            const doc = new DOMParser().parseFromString(String(reader.result), 'application/xml');
            const pts = Array.from(doc.querySelectorAll('rtept, trkpt, wpt'));
            waypoints = pts
                .map((p) => ({
                    lat: parseFloat(p.getAttribute('lat') || ''),
                    lon: parseFloat(p.getAttribute('lon') || ''),
                    legSpeedKt: fallbackSpd,
                }))
                .filter((w) => !Number.isNaN(w.lat) && !Number.isNaN(w.lon));
            recalculateRoute();
        };
        reader.readAsText(file);
    }

    function handleGpxImport(e: Event) {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) loadGpxFile(file);
    }
</script>

<style lang="less">
    /* SINGLE-SCROLL SIDEBAR INSIDE WINDY RHPANE */
    .exp-pane {
        position: relative;
        display: flex;
        flex-direction: column;
        height: 100%;
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
        font-size: 12px;
        box-sizing: border-box;
    }
    .gpx-drop-overlay {
        position: absolute;
        inset: 0;
        background: rgba(15, 23, 42, 0.88);
        backdrop-filter: blur(6px);
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        pointer-events: none;
    }
    .gpx-drop-box {
        border: 2px dashed #38bdf8;
        border-radius: 12px;
        padding: 28px 18px;
        text-align: center;
        color: #e0f2fe;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    .gpx-drop-icon { font-size: 28px; }
    .cc-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 10px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    }
    .cc-header-btns { display: flex; gap: 5px; align-items: center; }
    .cc-title { font-weight: 600; font-size: 13px; }
    .close-btn {
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(148, 163, 184, 0.3);
        color: #fff;
        border-radius: 6px;
        width: 24px;
        height: 24px;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
    }
    .close-btn:hover { background: rgba(239, 68, 68, 0.7); }
    .cc-body {
        flex: 1;
        overflow-y: auto;
        padding: 10px 10px 14px;
        display: flex;
        flex-direction: column;
        gap: 9px;
    }
    .cc-section {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(148, 163, 184, 0.14);
        border-radius: 8px;
        padding: 8px 9px;
    }
    .cc-label {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
        font-weight: 600;
        color: #94a3b8;
        margin-bottom: 6px;
    }
    .cc-hint {
        margin-top: 5px;
        font-size: 10px;
        color: #94a3b8;
    }
    .cc-row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
    .cc-checks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; font-size: 11px; }
    .cc-input, .cc-select {
        background: rgba(2, 6, 23, 0.6);
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 6px;
        padding: 3px 6px;
        font-size: 11px;
    }
    .cc-range { flex: 1; }
    .cc-field { font-size: 11px; display: flex; align-items: center; gap: 4px; }
    .cc-muted { font-size: 11px; color: #94a3b8; }
    .cc-wp-drawer {
        max-height: 170px;
        overflow-y: auto;
        margin-top: 8px;
        padding-top: 6px;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
    }
    .mini-link { background: none; border: none; color: #38bdf8; font-size: 10px; cursor: pointer; padding: 0; }

    /* FLOATING VIEWING CENTRE (safe margin above Windy bottom timeline) */
    .exp-viewer {
        position: fixed;
        bottom: 72px;
        left: 16px;
        width: min(860px, calc(100vw - 340px));
        background: rgba(15, 23, 42, 0.93);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 12px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
        font-size: 12px;
        z-index: 450;
        overflow: hidden;
    }
    .exp-viewer--min { width: min(560px, calc(100vw - 340px)); }
    .exp-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 7px 12px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
        cursor: grab;
        user-select: none;
    }
    .exp-header:active { cursor: grabbing; }
    .exp-brand {
        display: flex;
        align-items: baseline;
        gap: 10px;
        flex: 1;
        min-width: 0;
        overflow: hidden;
    }
    .exp-title { font-weight: 600; font-size: 13px; white-space: nowrap; }
    .exp-meta {
        color: #94a3b8;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .exp-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
        white-space: nowrap;
    }

    .scrubber-strip {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 12px;
        background: rgba(2, 6, 23, 0.4);
        border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }
    .scrubber-strip input[type='range'] { flex: 1; }
    .scrub-badge {
        background: rgba(34, 211, 238, 0.16);
        border: 1px solid rgba(34, 211, 238, 0.4);
        color: #67e8f9;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
    .exp-body { padding: 8px 12px 10px; }
    .status-line { font-size: 11px; color: #93c5fd; margin-bottom: 6px; }

    .pill-btn {
        background: rgba(255, 255, 255, 0.08);
        color: #f1f5f9;
        border: 1px solid rgba(148, 163, 184, 0.25);
        padding: 4px 9px;
        border-radius: 999px;
        cursor: pointer;
        font-size: 11px;
        font-weight: 500;
        white-space: nowrap;
    }
    .pill-btn:hover { background: rgba(255, 255, 255, 0.15); }
    .pill-btn--amber { background: #d97706; border-color: #f59e0b; color: #fff; }
    .pill-btn--green { background: #16a34a; border-color: #22c55e; color: #fff; font-weight: 600; }
    .pill-btn--blue { background: #0284c7; border-color: #38bdf8; color: #fff; }
    .pill-btn--red { background: #991b1b; border-color: #ef4444; color: #fff; }
    .pill-btn--ghost { background: transparent; border-color: transparent; color: #94a3b8; }
    .ship-ok { color: #4ade80; font-size: 11px; font-weight: 600; }

    .wp-card { background: rgba(255, 255, 255, 0.05); padding: 5px 7px; border-radius: 6px; margin-bottom: 4px; }
    .wp-row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
    .leg-meta { color: #cbd5e1; font-size: 11px; font-variant-numeric: tabular-nums; }
    .ddm-input { width: 92px; font-size: 11px; }
    .num-input { width: 46px; font-size: 11px; }

    .leg-summary-strip { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
    .leg-pill {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid #475569;
        border-radius: 6px;
        padding: 3px 8px;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
    }
    .leg-pill--alert { border-color: #ef4444; background: rgba(220, 38, 38, 0.18); }
    .badge { background: #334155; padding: 1px 5px; border-radius: 4px; }

    /* TRANSPOSED TABLE */
    .table-wrap {
        max-height: 240px;
        overflow: auto;
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 8px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 11px; font-variant-numeric: tabular-nums; }
    th, td { padding: 4px 8px; border-bottom: 1px solid rgba(148, 163, 184, 0.12); text-align: left; white-space: nowrap; }
    th { background: #0f172a; color: #94a3b8; font-weight: 600; }
    .transposed-table thead th { position: sticky; top: 0; z-index: 2; }
    .transposed-table .sticky-col {
        position: sticky;
        left: 0;
        z-index: 3;
        background: #0f172a;
        border-right: 1px solid rgba(148, 163, 184, 0.25);
    }
    .transposed-table thead .sticky-col { z-index: 4; }
    .transposed-table td, .transposed-table .time-col { cursor: pointer; }
    .col-alert { box-shadow: inset 0 3px 0 #ef4444; }
    .col-selected { outline: 1px solid #22d3ee; background: rgba(34, 211, 238, 0.16) !important; }
    .row-alert { box-shadow: inset 3px 0 0 #ef4444; }
    .row-selected { outline: 1px solid #22d3ee; background: rgba(34, 211, 238, 0.14); }
    .dir-arrow { display: inline-block; font-weight: bold; }
    .empty-hint { color: #94a3b8; font-style: italic; padding: 4px 0; }

    .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.72);
        backdrop-filter: blur(6px);
        z-index: 1200;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .modal-card {
        width: 90vw;
        height: 85vh;
        background: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.3);
        border-radius: 14px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7);
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    .guide-modal {
        width: min(640px, 75vw);
        max-height: 74vh;
        background: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.3);
        border-radius: 14px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        color: #e2e8f0;
    }
    .guide-body { padding: 14px 18px; overflow-y: auto; line-height: 1.5; font-size: 12px; }
    .guide-body h3 { margin: 12px 0 4px; color: #38bdf8; font-size: 13px; }
    .guide-body h3:first-child { margin-top: 0; }
    .guide-body p { margin: 0 0 8px; }
    .guide-body code { background: rgba(255, 255, 255, 0.08); padding: 1px 4px; border-radius: 4px; }
    .guide-credit {
        margin-top: 14px;
        padding-top: 10px;
        border-top: 1px solid rgba(148, 163, 184, 0.16);
        text-align: center;
        font-size: 10px;
        color: #64748b;
    }

    .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 16px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }
    .modal-col-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        padding: 8px 16px;
        background: rgba(255, 255, 255, 0.03);
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
        font-size: 11px;
    }
    .modal-table-wrap { flex: 1; overflow: auto; }

    :global(.exp-wp-dot-wrap) { background: transparent; border: none; }
    :global(.exp-wp-dot) {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #f59e0b;
        border: 2px solid #111827;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        box-sizing: border-box;
    }
    :global(.exp-wp-label) {
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid rgba(245, 158, 11, 0.6);
        color: #fef3c7;
        font-size: 10px;
        font-weight: 600;
        padding: 1px 4px;
        border-radius: 4px;
        box-shadow: none;
    }
    :global(.exp-vessel-dot) {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #22d3ee;
        border: 2px solid #0f172a;
        box-shadow: 0 0 8px rgba(34, 211, 238, 0.9);
        box-sizing: border-box;
    }
    :global(.exp-live-ship-dot) {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: #4ade80;
        border: 2px solid #052e16;
        box-shadow: 0 0 8px rgba(74, 222, 128, 0.95);
        box-sizing: border-box;
    }
</style>