/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#e50914',
        secondary: '#141414',
        background: '#000000',
        text: '#ffffff',
      },
    },
  },
  plugins: [],
}