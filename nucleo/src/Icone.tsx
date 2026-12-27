/** O peso do prumo, preto no papel. O mesmo desenho está em android/res/drawable/ic_fg.xml e desktop/icones. */
export const Marca = ({ t = 28 }: { t?: number }) => <svg className="marca" width={t} height={t} viewBox="0 0 1024 1024" aria-hidden>
  <rect x="16" y="16" width="992" height="992" rx="236" fill="#fff" stroke="var(--linha)" strokeWidth="32" />
  <path d="M512 204V392" stroke="#171717" strokeWidth="40" strokeLinecap="round" />
  <path d="M410 364H614Q706 364 690 450Q660 612 550 794Q512 850 474 794Q364 612 334 450Q318 364 410 364Z" fill="#171717" />
</svg>;
