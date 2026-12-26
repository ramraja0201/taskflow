import { getInitials } from "../../utils/formatUtils";

export function Avatar({ name, src, size = "md", className = "" }) {
  if (src) {
    return <img src={src} alt={name || "User avatar"} className={`avatar avatar-${size} ${className}`.trim()} />;
  }

  return (
    <span className={`avatar avatar-${size} ${className}`.trim()} aria-label={name || "User"}>
      {getInitials(name)}
    </span>
  );
}
