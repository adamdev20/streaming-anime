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
        ink: '#0C1517',
        surface: '#132124',
        brand: '#6FD6B8',
        muted: '#9DB5B1',
      },
    },
  },
  plugins: [],
};
