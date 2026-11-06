/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#082f49',
        },
        // Design-system tokens
        'ds-primary': '#b4c5ff',
        'ds-on-surface-variant': '#c3c6d7',
        'ds-background': '#0b1326',
        'ds-primary-fixed': '#dbe1ff',
        'ds-secondary-fixed-dim': '#4edea3',
        'ds-surface-container-lowest': '#060e20',
        'ds-on-primary': '#002a78',
        'ds-on-surface': '#dae2fd',
        'ds-surface-bright': '#31394d',
        'ds-surface': '#0b1326',
        'ds-on-background': '#dae2fd',
        'ds-surface-variant': '#2d3449',
        'ds-error': '#ffb4ab',
        'ds-surface-container-low': '#131b2e',
        'ds-surface-container': '#171f33',
        'ds-surface-container-high': '#222a3d',
        'ds-surface-container-highest': '#2d3449',
        'ds-secondary-container': '#00a572',
        'ds-on-secondary-container': '#00311f',
        'ds-tertiary': '#ffb95f',
        'ds-secondary': '#4edea3',
        'ds-outline': '#8d90a0',
        'ds-outline-variant': '#434655',
        'ds-primary-container': '#2563eb',
        'ds-on-primary-container': '#eeefff',
        'ds-error-container': '#93000a',
      },
      fontFamily: {
        'jakarta': ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
