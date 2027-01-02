/*
 * WalletTypeArt.tsx · The two drawings of "What is it for?" in the Add wallet pop-up, flat like the category icons:
 * a wallet with cash (Spending) and a piggy bank (Savings). Decorative, with the same colors in light and dark.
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
