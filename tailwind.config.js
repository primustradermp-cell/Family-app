/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        brand: ['"Playfair Display"', 'Georgia', 'serif'],
        memories: ['"Fraunces"', 'Georgia', 'serif'],
      },
      colors: {
        cream: {
          50: '#FFFEFA',
          100: '#F5F2EA',
          200: '#EFEBE1',
          300: '#E8E2D7',
        },
        charcoal: {
          50: '#F5EDE3',
          200: '#C9BAAB',
          400: '#8C7E71',
          500: '#6D6258',
          600: '#534940',
          700: '#383B35',
          750: '#4C4036',
          800: '#362D26',
          850: '#2E2620',
          900: '#261F1B',
        },
        sage: {
          50: '#F2F5F1',
          100: '#E3EAE2',
          200: '#C7D6C5',
          300: '#A5B9A2',
          350: '#91A88B',
          400: '#849B81',
          500: '#6E866B',
          600: '#566C53',
        },
        terracotta: {
          50: '#FAF2EF',
          100: '#F3E3DC',
          200: '#E2C0B3',
          300: '#C58A73',
          400: '#B97964',
          500: '#A3644F',
          600: '#874F3D',
        },
        slatewarm: {
          50: '#F0F3F6',
          100: '#E1E7ED',
          300: '#99ADBF',
          400: '#7B90A3',
          500: '#617689',
        },
      },
      borderRadius: {
        card: '20px',
        sheet: '24px',
      },
      boxShadow: {
        card: '0 2px 14px -4px rgba(56, 59, 53, 0.05), 0 1px 2px rgba(56, 59, 53, 0.03)',
        'card-hover': '0 8px 22px -6px rgba(56, 59, 53, 0.08), 0 2px 5px rgba(56, 59, 53, 0.04)',
        'card-dark': '0 4px 18px -4px rgba(0, 0, 0, 0.28), 0 1px 2px rgba(0, 0, 0, 0.18)',
        soft: '0 8px 28px -6px rgba(56, 59, 53, 0.14)',
        fab: '0 8px 24px -4px rgba(56, 59, 53, 0.22), 0 2px 6px rgba(56, 59, 53, 0.10)',
        elevated:
          '0 6px 16px -3px rgba(86, 108, 83, 0.42), 0 2px 6px -1px rgba(56, 59, 53, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
        'elevated-dark':
          '0 6px 16px -3px rgba(0, 0, 0, 0.45), 0 2px 6px -1px rgba(145, 168, 139, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.95) translateY(6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'pop-check': {
          '0%': { transform: 'scale(0.84)' },
          '50%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out',
        'slide-up': 'slide-up 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        'scale-in': 'scale-in 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
        'pop-check': 'pop-check 0.24s cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
