/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        bengali: ['var(--font-hind-siliguri)', 'var(--font-noto-bengali)', 'sans-serif'],
        vintage: ['var(--font-noto-bengali)', 'var(--font-hind-siliguri)', 'sans-serif'],
      },
      colors: {
        bangla: {
          darkGreen: '#0f2916',
          boardGreen: '#8be08b',
          innerGreen: '#7ad67a',
          tileGreen: '#9be89b',
          crimson: '#b91c1c',
          gold: '#fde047',
        }
      }
    },
  },
  plugins: [],
};
