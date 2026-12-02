// Stand-in for the screens that are built in Y-K8. Shows what the screen will use.
export default function Placeholder({ screen }) {
  return (
    <>
      <div className="page-head">
        <h1>{screen.title}</h1>
      </div>
      <div className="card">
        <p>
          Screen {screen.id} of 10. Coming in the next step (Y-K8); the wireframe is in <code>docs/diagrams/wireframes/</code>.
        </p>
        <table className="info">
          <tbody>
            <tr><th>Route</th><td><code>{screen.path}</code></td></tr>
            <tr><th>Roles</th><td>{screen.roles.join(", ")}</td></tr>
            <tr><th>API</th><td><code>{screen.api}</code></td></tr>
            <tr><th>Mock data</th><td><code>{screen.mock}</code></td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
