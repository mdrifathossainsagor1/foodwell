export default function SeatPicker({ table, limit, selected, onChange, className = '' }) {
  const maxSeats = Math.min(Number(limit) || 1, Number(table.capacity) || 1)
  const reservedSeats = new Set(table.reserved_seats || [])
  return (
    <fieldset className={`seat-picker ${className}`.trim()}>
      <legend>Select seats · up to {maxSeats} per order</legend>
      <div>
        {Array.from({ length: Number(table.capacity) }, (_, index) => index + 1).map((seatNumber) => {
          const reserved = reservedSeats.has(seatNumber)
          const isSelected = selected.includes(seatNumber)
          return (
            <label className={reserved ? 'is-reserved' : ''} key={seatNumber}>
              <input
                type="checkbox"
                checked={isSelected}
                disabled={reserved || (!isSelected && selected.length >= maxSeats)}
                onChange={() => onChange(isSelected
                  ? selected.filter((seat) => seat !== seatNumber)
                  : [...selected, seatNumber])}
              />
              Seat {seatNumber}{reserved ? ' · Booked' : ''}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
