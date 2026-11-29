/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
      },
      colors: {
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--primary-foreground)',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          foreground: 'var(--secondary-foreground)',
        },
        destructive: {
          DEFAULT: 'var(--destructive)',
          foreground: 'var(--foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--accent-foreground)',
        },
        popover: {
          DEFAULT: 'var(--popover)',
          foreground: 'var(--popover-foreground)',
        },
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        brand: {
          50: '#f2f5f8',
          100: '#d5e3ff',
          200: '#c4c6cf',
          300: '#8ba4cf',
          400: '#465f86',
          500: '#2d476d',
          600: '#1f3a5f',
          700: '#152740',
          800: '#032448',
          900: '#001c3b',
          950: '#001126',
        },
        archive: {
          canvas: '#f9f9f7',
          paper: '#ffffff',
          subtle: '#f4f4f2',
          container: '#eeeeec',
          high: '#e8e8e6',
          highest: '#e2e3e1',
          border: '#e2e2de',
          outline: '#c4c6cf',
          ink: '#1a1c1b',
          slate: '#5a6065',
          muted: '#7e848a',
          present: '#2f6b4f',
          'present-bg': '#f2f7f4',
          absent: '#9b2c2c',
          'absent-bg': '#faf2f2',
          pending: '#8a6d1d',
          'pending-bg': '#faf6ed',
        },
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
  plugins: [require("tailwindcss-animate")],
};
