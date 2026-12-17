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
        ink: '#0E0F12',
        surface: '#18191E',
        brand: '#F47521',
        muted: '#A1A3AB',
      },
    },
  },
  plugins: [],
};
