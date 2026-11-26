export default function Toast({ mensaje, visible }) {
  return (
    <div className={`toast${visible ? ' visible' : ''}`}>
      {mensaje}
    </div>
  )
}
