import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter({ strict: true })
		})
	],
	server: { port: 5317, strictPort: true },
	preview: { port: 5318, strictPort: true },
	build: { target: 'es2022', chunkSizeWarningLimit: 900 },
	test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 30_000 }
});
