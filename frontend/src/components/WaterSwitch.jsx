import { WATER_THEMES, usePond } from "../context/PondContext";

export default function WaterSwitch({ className = "" }) {
  const { theme, setTheme } = usePond();

  return (
    <div
      className={`water-switch ${className}`.trim()}
      role="radiogroup"
      aria-label="Color palette"
    >
      {WATER_THEMES.map((item) => (
        <button
          key={item.id}
          type="button"
          role="radio"
          aria-checked={theme === item.id}
          aria-label={`${item.label} theme`}
          title={`${item.label} theme`}
          className="water-switch__btn"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setTheme(item.id, {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            });
          }}
        >
          <span
            className="water-switch__dot"
            style={{ background: item.swatch }}
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}
