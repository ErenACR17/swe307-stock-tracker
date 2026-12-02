import { Link } from "react-router-dom";

export function Forbidden() {
  return (
    <>
      <div className="page-head"><h1>No access</h1></div>
      <div role="alert" className="alert">You do not have permission for this action.</div>
      <p><Link to="/">Back to the dashboard</Link></p>
    </>
  );
}

export function NotFound() {
  return (
    <>
      <div className="page-head"><h1>Page not found</h1></div>
      <p><Link to="/">Back to the dashboard</Link></p>
    </>
  );
}
