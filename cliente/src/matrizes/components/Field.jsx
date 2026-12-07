export default function Field({ label, htmlFor, erro, dica, obrigatorio, children }) {
  return (
    <div className={'field' + (erro ? ' has-error' : '')}>
      <label htmlFor={htmlFor}>
        {label}{obrigatorio && <span className="req" aria-hidden="true"> *</span>}
      </label>
      {children}
      {dica && !erro && <p className="hint">{dica}</p>}
      {erro && <p className="error" role="alert">{erro}</p>}
    </div>
  )
}
