// Short, simple lines that rotate bottom-right. Every 4 s on the intro / loading, every 15 s on Home (Settings can change it).
export const QUOTES = [
  'Every number tells a story.',
  'See clearly. Decide fast.',
  'Every project matters.',
  'Small steps, big results.',
  'Trust the numbers.',
  'Every team starts with one idea.'
];

export function startQuotes(el, seconds) {
  let i = Math.floor(Math.random() * QUOTES.length);
  const show = () => {
    el.classList.remove('on');
    setTimeout(() => { el.textContent = QUOTES[i++ % QUOTES.length]; el.classList.add('on'); }, 400);
  };
  show();
  const id = setInterval(show, seconds * 1000);
  return () => { clearInterval(id); el.classList.remove('on'); };
}
