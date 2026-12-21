/** Build: npm run build:css */
module.exports = {
  content: ['./index.html', './js/**/*.js', './routines/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', '"Segoe UI"', 'Roboto', 'sans-serif'],
        display: ['Audiowide', 'system-ui', 'sans-serif'],
        marquee: ['Monoton', 'Audiowide', 'system-ui', 'sans-serif']
      },
      colors: {
        // 80s neon night. `hot` is the filled-button pink (white text reads on it); `pink` is for text and glow.
        neon: {
          bg: '#0B0420',
          card: '#160A30',
          elevated: '#241047',
          border: '#3B2266',
          pink: '#FF4FA0',
          hot: '#D0176B',
          cyan: '#2DE2E6',
          yellow: '#FFD319',
          green: '#3DFFA2',
          orange: '#FF9E3D',
          red: '#FF4D5E',
          purple: '#B967FF',
          gray: '#A99BCB'
        }
      }
    }
  }
};
