/*
 * WalletTypeArt.tsx · The drawings of the wallet pop-ups, flat like the category icons. "What is it for?": a wallet with
 * cash (Spending) and a piggy bank (Savings). "What kind is it?": a bank, and a phone with a card (E-wallet).
 * Decorative, with the same colors in light and dark.
 */

/** A blue wallet with a bill sticking out. */
export function SpendingArt() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="block size-full">
      <g transform="rotate(-7 50 30)">
        <rect x="26" y="14" width="46" height="34" rx="6" fill="#8ED3A0" />
        <rect x="31" y="19" width="36" height="24" rx="4" fill="none" stroke="#3F9A5B" strokeWidth="2.4" />
        <circle cx="49" cy="30" r="6" fill="#3F9A5B" />
      </g>
      <rect x="12" y="32" width="72" height="50" rx="14" fill="#123FB8" />
      <rect x="12" y="32" width="70" height="47" rx="14" fill="#1E5EFF" />
      <path d="M22 41h48" stroke="#6D9BFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M62 48h22a5 5 0 0 1 5 5v11a5 5 0 0 1-5 5H62a10.5 10.5 0 0 1 0-21z" fill="#0F348F" />
      <circle cx="64" cy="58.5" r="4.6" fill="#FFC94D" />
    </svg>
  )
}

/** A pink piggy bank and the coin going in. */
export function SavingsArt() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="block size-full">
      <circle cx="50" cy="17" r="11" fill="#E79A12" />
      <circle cx="49" cy="16" r="10.5" fill="#FFC94D" />
      <path d="M49 10.5v11" stroke="#C47F08" strokeWidth="3" strokeLinecap="round" />
      <path d="M85 47c6 0 7-6 3-9" stroke="#D63F82" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <rect x="28" y="70" width="12" height="15" rx="5" fill="#C93A7D" />
      <rect x="60" y="70" width="12" height="15" rx="5" fill="#C93A7D" />
      <path d="M26 27c7 0 12 4 15 9l-15 9c-4-6-5-14 0-18z" fill="#D63F82" />
      <ellipse cx="52" cy="54" rx="34" ry="25" fill="#D9488A" />
      <ellipse cx="51" cy="52.5" rx="33" ry="23.5" fill="#F571AA" />
      <rect x="40" y="33" width="22" height="4.6" rx="2.3" fill="#A82763" />
      <rect x="10" y="46" width="15" height="19" rx="7" fill="#F9A3C7" />
      <circle cx="15" cy="53" r="1.8" fill="#A82763" />
      <circle cx="15" cy="59" r="1.8" fill="#A82763" />
      <circle cx="32" cy="48" r="3.2" fill="#3A1024" />
    </svg>
  )
}

/** A bank with a peso coin on its roof. */
export function BankArt() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="block size-full">
      <rect x="12" y="76" width="74" height="11" rx="5.5" fill="#3730A3" />
      <rect x="12" y="75" width="72" height="9" rx="4.5" fill="#4F46E5" />
      <rect x="18" y="44" width="62" height="32" fill="#C7D2FE" />
      {[22, 43, 64].map((x) => <rect key={x} x={x} y="43" width="11" height="33" rx="3" fill="#FFFFFF" />)}
      <path d="M45 9.5a8 8 0 0 1 8 0l31 18.5a5 5 0 0 1 2.5 4.3V40a5 5 0 0 1-5 5H16.5a5 5 0 0 1-5-5v-7.7A5 5 0 0 1 14 28z" fill="#3730A3" />
      <path d="M44.5 8.5a8 8 0 0 1 8 0l31 18.5a4 4 0 0 1 2 3.5V37a5 5 0 0 1-5 5h-64a5 5 0 0 1-5-5v-6.5a4 4 0 0 1 2-3.5z" fill="#6366F1" />
      <circle cx="48.5" cy="27.5" r="9.5" fill="#FFC94D" />
      <path d="M46.3 32.5v-9.7h3a2.9 2.9 0 0 1 0 5.8h-3M44 25h9M44 27.4h9" stroke="#B87405" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A phone sending a payment, with a card in front. */
export function EwalletArt() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="block size-full">
      <rect x="33" y="8" width="42" height="80" rx="11" fill="#0B6E65" />
      <rect x="33" y="8" width="39" height="78" rx="11" fill="#14B8A6" />
      <rect x="38" y="17" width="29" height="58" rx="5" fill="#E6FAF6" />
      <rect x="48" y="11.5" width="9" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.7" />
      <rect x="46" y="79" width="13" height="2.8" rx="1.4" fill="#FFFFFF" opacity="0.75" />
      <g transform="rotate(-9 38 48)">
        <rect x="10" y="32" width="53" height="35" rx="8" fill="#123FB8" />
        <rect x="10" y="31" width="51" height="33" rx="8" fill="#1E5EFF" />
        <rect x="16" y="39" width="10" height="8" rx="2.5" fill="#FFC94D" />
        <path d="M17 56h15" stroke="#9DBBFF" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      <path d="M79 25a12 12 0 0 1 0 15M85.5 19.5a21 21 0 0 1 0 26" stroke="#FFC94D" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  )
}
