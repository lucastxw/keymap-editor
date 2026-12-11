const styles = {
  selector: {
    display: 'inline-flex',
    flexDirection: 'column',
    gap: '2px',
    margin: '0'
  },
  label: {
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: 'var(--text-muted)'
  },
  select: {
    padding: '5px 9px',
    borderRadius: '6px',
    border: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--bg-page)',
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.84rem',
    fontWeight: 600
  }
}

export default function Selector (props) {
  const { id, label, value, choices, onUpdate } = props
  const handleSelect = e => {
    const index = e.target.value
    if (index === '') return
    const choice = choices[index]?.id
    if (choice !== undefined) {
      onUpdate(choice)
    }
  }

  function index (val) {
    const result = choices.findIndex(choice => choice.id === val)
    return result === -1 ? '' : result
  }

  return (
    <div style={styles.selector}>
      <label htmlFor={id} style={styles.label}>
        {label}
      </label>
      <select id={id} style={styles.select} onChange={handleSelect} value={index(value)}>
        {choices.map(({ name }, i) => (
          <option key={i} value={i}>{name}</option>
        ))}
      </select>
    </div>
  )
}
