import type { Config } from 'tailwindcss';

// Only Tailwind's reset is used; all styling lives in src/app/globals.css.
const config: Config = { content: ['./src/**/*.{ts,tsx}'] };
export default config;
