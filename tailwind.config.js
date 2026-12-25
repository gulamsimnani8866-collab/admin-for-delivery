/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f6ff',
          100: '#e0edff',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#1e3a8a',
        },
        cyber: {
          bg: '#1a1208',
          card: '#241b10',
          border: '#3a2e1a',
          accent: '#ea580c',
          orange: '#f97316',
          purple: '#8b5cf6',
          neon: '#10b981',
          gold: '#f0e6c8'
        },
        route: {
          DEFAULT: '#f97316',
          hover: '#ea580c',
          soft: '#fff7ed',
          border: '#fed7aa'
        },
        ink: {
          DEFAULT: '#1a1208',
          secondary: '#475569',
          muted: '#64748b'
        },
        line: {
          DEFAULT: '#e6dcce',
          strong: '#d8c8b4'
        },
        canvas: '#fcf9f2',
        surface: '#ffffff',
        subtle: '#f1f5f9',
        harbor: '#1a1208',
        signal: {
          DEFAULT: '#f59e0b',
          soft: '#fffbeb'
        },
        verified: {
          DEFAULT: '#059669',
          soft: '#ecfdf5',
          border: '#a7f3d0'
        },
        exception: {
          DEFAULT: '#e11d48',
          soft: '#fff1f2',
          border: '#fecdd3'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Outfit', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        heading: ['Outfit', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 20px -5px rgba(249, 115, 22, 0.45)',
        'glow-orange': '0 0 20px -5px rgba(249, 115, 22, 0.45)',
        'glow-indigo': '0 0 20px -5px rgba(234, 88, 12, 0.4)',
        'glow-emerald': '0 0 20px -5px rgba(16, 185, 129, 0.4)',
        'glow-amber': '0 0 20px -5px rgba(245, 158, 11, 0.4)',
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'panel': '0 4px 16px -2px rgba(26, 18, 8, 0.08)'
      }
    },
  },
  plugins: [],
}
