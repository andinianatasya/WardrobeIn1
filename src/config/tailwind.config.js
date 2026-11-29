tailwind.config = {
  theme: {
    extend: {
      colors: {
        navy: '#1E293B',
        ink: '#0B1526',
        cream: '#FAF8F4',
        sand: '#F3F1EC',
        rust: '#A63D26',
        blush: '#FDDAD3',
        sage: '#7A9A82',
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        pop: {
          from: { transform: 'scale(0.97)', opacity: '0.5' },
          to: { transform: 'none', opacity: '1' },
        },
      },
      animation: {
        pop: 'pop 0.35s ease',
      },
    },
  },
};
