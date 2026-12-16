/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Nunito', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Nunito', 'Nunito', 'sans-serif'],
      },
      colors: {
        base: '#12131F',
        surface: '#1B1D2E',
        brand: '#FF6B4A',
        muted: '#A6AAC4',
      },
    },
  },
  plugins: [],
};
