export default function LanguageControl({ compact = false, dark = false }) {
  const classes = ['language-control', compact && 'compact', dark && 'dark'].filter(Boolean).join(' ')
  return (
    <div className={classes} aria-label="Site language">
      {!compact && <span>Language</span>}
      <strong>English</strong>
    </div>
  )
}
