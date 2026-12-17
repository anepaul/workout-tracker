/** Build: npx tailwindcss@3 -c tailwind.config.js -i src/input.css -o app.css --minify */
module.exports = {
  content: ['./index.html'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      colors: {
        ios: {
          bg: '#000000',
          card: '#1C1C1E',
          elevated: '#2C2C2E',
          border: '#38383A',
          blue: '#0A84FF',
          green: '#30D158',
          orange: '#FF9F0A',
          red: '#FF453A',
          purple: '#BF5AF2',
          gray: '#8E8E93',
        }
      }
    }
  }
};
