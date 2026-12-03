// Rwanda-inspired palette (sky blue, sun yellow, green). Text colours are chosen for 4.5:1 contrast.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        sky: { DEFAULT: '#00A1DE', dark: '#0B5E85', soft: '#E6F5FC' },
        sun: { DEFAULT: '#FAD201', soft: '#FFF8D6' },
        leaf: { DEFAULT: '#20603D', soft: '#E6F2EA' },
        ink: '#1B2A34',
        mute: '#4A5A66',
      },
      fontFamily: { sans: ['system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'] },
    },
  },
  plugins: [],
};
