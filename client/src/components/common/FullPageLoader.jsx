export function FullPageLoader({ message = "Loading TaskFlow..." }) {
  return (
    <div className="full-page-loader">
      <div className="spinner" />
      <p className="text-sm text-secondary">{message}</p>
    </div>
  );
}
