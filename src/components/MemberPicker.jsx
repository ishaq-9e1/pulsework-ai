export default function MemberPicker({ name, label, options, register, error }) {
  return <div className="form-field"><span className="font-medium">{label}</span>
    <div className="member-options">{options.length ? options.map(option =>
      <label key={option._id}><input type="checkbox" value={option._id} {...register(name)} />{option.fullName || option.name}</label>) : <p>No eligible records available.</p>}</div>
    {error && <p className="field-error">{error.message}</p>}
  </div>;
}
