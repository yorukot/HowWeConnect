import { defineConfig } from '@playwright/test';

/**
 * Runs against the built site in a real Chromium. `CHROME` may point at an installed
 * browser; otherwise Playwright's own is used. WebGL is rendered in software, so these
 * tests verify behaviour and pictures, not speed.
 */
export default defineConfig({
	testDir: 'tests/e2e',
	outputDir: 'test-results',
	timeout: 180_000,
	expect: { timeout: 45_000 },
	fullyParallel: true,
	workers: 3,
	reporter: [['list']],
	use: {
		baseURL: 'http://localhost:5318',
		viewport: { width: 1000, height: 640 },
		launchOptions: {
			executablePath: process.env.CHROME,
			args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
		}
	},
	webServer: { command: 'pnpm preview', port: 5318, reuseExistingServer: false }
});
