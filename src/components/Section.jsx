export default function Section({ id, tag, title, intro, children }) {
  return (
    <section id={id} className="section">
      <div className="wrap">
        <p className="tag">// {tag}</p>
        <h2>{title}</h2>
        {intro && <p className="intro">{intro}</p>}
        {children}
      </div>
    </section>
  );
}
