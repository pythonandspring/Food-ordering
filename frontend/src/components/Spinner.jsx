import { Spinner as BaseSpinner } from "./Loaders";

export default function Spinner({ label = "Loading…", full = false }) {
  return (
    <div className={full ? "page-loader" : "spinner-wrap"}>
      <BaseSpinner size={full ? 28 : 22} />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
