import { chromium } from 'playwright-core';

// CHROMIUM_PATH points to a browser that is already on the machine.
export function launch() {
    return chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
}
