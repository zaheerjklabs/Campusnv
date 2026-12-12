/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        campus: {
          blue: '#1a73e8',
          blueDark: '#1557b0',
          green: '#1e8e3e',
          amber: '#f9ab00',
          red: '#d93025',
        },
      },
      boxShadow: {
        mapCard: '0 2px 6px rgba(60, 64, 67, 0.15), 0 1px 2px rgba(60, 64, 67, 0.3)',
      },
    },
  },
  plugins: [],
};
