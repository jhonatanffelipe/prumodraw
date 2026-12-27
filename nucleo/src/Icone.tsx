export const Marca = ({ t = 28 }: { t?: number }) => <svg width={t} height={t} viewBox="0 0 100 100" aria-hidden>
  <defs><linearGradient id="mf" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#383a4c" /><stop offset="1" stopColor="#15161e" /></linearGradient>
    <linearGradient id="mt" gradientUnits="userSpaceOnUse" x1="30" y1="26" x2="70" y2="70"><stop stopColor="#bd93f9" /><stop offset="1" stopColor="#ff79c6" /></linearGradient></defs>
  <rect width="100" height="100" rx="24" fill="url(#mf)" />
  <path d="M62 74H36C31 74 28 71 28 66V38C28 33 31 30 36 30H60C65 30 68 33 68 38V44" fill="none" stroke="url(#mt)" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
  <circle cx="60" cy="74" r="8.2" fill="#8be9fd" />
  <path d="M59.5 45.5q0 -5.5 5.5 -5.5h6q5.5 0 5.5 5.5q0 2.2 -1 4.2l-5.2 11.4q-2.3 4.3 -4.6 0l-5.2 -11.4q-1 -2 -1 -4.2z" fill="#50fa7b" />
</svg>;
