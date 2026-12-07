export default function LanguageControl({ language, onChange, compact = false, dark = false }) {
  const classes = ['language-control', compact && 'compact', dark && 'dark'].filter(Boolean).join(' ')
  return (
    <div className={classes} role="group" aria-label="Language">
      {!compact && <span>Language</span>}
      <button type="button" aria-pressed={language === 'bn'} onClick={() => onChange('bn')}>বাংলা</button>
      <button type="button" aria-pressed={language === 'en'} onClick={() => onChange('en')}>English</button>
    </div>
  )
}
