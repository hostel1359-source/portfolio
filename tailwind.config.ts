import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#efe7d6',
          light: '#f6f0e3',
          cream: '#ddd2bb',
        },
        wood: {
          DEFAULT: '#2a251f',
          light: '#6b6152',
        },
        ink: {
          DEFAULT: '#2a251f',
          light: '#6b6152',
          muted: '#8a7f6d',
        },
        accent: {
          blue: '#2a251f',
          violet: '#b4472c',
          cyan: '#d9c9a3',
          butter: '#e3cf9e',
          peach: '#b4472c',
          sky: '#d9c9a3',
        },
      },
      fontFamily: {
        display: ['var(--font-instrument-serif)', 'var(--font-space-grotesk)', 'serif'],
        sans: ['var(--font-space-grotesk)', 'system-ui', 'sans-serif'],
        pixel: ['var(--font-silkscreen)', 'monospace'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
        hand: ['var(--font-caveat)', 'cursive'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'bounce-slow': 'bounce 3s ease-in-out infinite',
        'fade-in': 'fadeIn 0.6s ease-out forwards',
        'slide-up': 'slideUp 0.6s ease-out forwards',
        'draw': 'draw 1.5s ease-out forwards',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        draw: {
          '0%': { strokeDashoffset: '100' },
          '100%': { strokeDashoffset: '0' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
