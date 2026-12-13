/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#071124',
          900: '#0B1933',
          800: '#13274C',
          700: '#1E3A6E',
          600: '#2B5091',
          100: '#E8EEF8',
          50: '#F4F7FC',
        },
        cream: {
          50: '#FDFBF7',
          100: '#F8F4EC',
          200: '#EFE8DA',
          300: '#E2D7C3',
        },
        coral: {
          600: '#D95338',
          500: '#F06449',
          400: '#F5846D',
          100: '#FDECE8',
          50: '#FFF6F4',
        },
        emerald: {
          600: '#0D9468',
          500: '#10B981',
          100: '#D1FAE5',
        },
        amber: {
          600: '#D97706',
          500: '#F59E0B',
          100: '#FEF3C7',
        },
        slate: {
          900: '#0F172A',
          700: '#334155',
          500: '#64748B',
          400: '#94A3B8',
          200: '#E2E8F0',
          100: '#F1F5F9',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 3px rgba(11, 25, 51, 0.05), 0 6px 20px rgba(11, 25, 51, 0.04)',
        'card-hover': '0 4px 12px rgba(11, 25, 51, 0.08), 0 12px 28px rgba(11, 25, 51, 0.06)',
        'soft': '0 2px 8px rgba(11, 25, 51, 0.06)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
    },
  },
  plugins: [],
}
