/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        cream: {
          50: '#FCFBF8',
          100: '#F8F6F0',
          200: '#F1EDE4',
          300: '#EAE6DC',
        },
        charcoal: {
          50: '#F2EFE8',
          200: '#C8C5BC',
          400: '#898A80',
          500: '#6D6E65',
          600: '#4F514B',
          700: '#383A35',
          800: '#292A26',
          850: '#232420',
          900: '#1D1E1B',
        },
        sage: {
          50: '#F3F6F2',
          100: '#E5ECE3',
          200: '#CBD9C8',
          300: '#ADC1AA',
          400: '#8FA58B',
          500: '#728A6E',
          600: '#5A7057',
        },
        terracotta: {
          50: '#FAF2EF',
          100: '#F4E3DC',
          200: '#E5C3B6',
          400: '#C98570',
          500: '#B26E59',
          600: '#945643',
        },
        slatewarm: {
          50: '#F1F4F7',
          100: '#E2E9EF',
          400: '#7E93A6',
          500: '#63788B',
        },
      },
      borderRadius: {
        card: '20px',
        sheet: '24px',
      },
      boxShadow: {
        card: '0 2px 18px -4px rgba(56, 58, 53, 0.05), 0 1px 3px rgba(56, 58, 53, 0.03)',
        'card-hover': '0 8px 26px -6px rgba(56, 58, 53, 0.08), 0 2px 6px rgba(56, 58, 53, 0.04)',
        'card-dark': '0 4px 20px -4px rgba(0, 0, 0, 0.35)',
        soft: '0 6px 24px -6px rgba(56, 58, 53, 0.12)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-check': {
          '0%': { transform: 'scale(0.85)' },
          '50%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
        'pop-check': 'pop-check 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
