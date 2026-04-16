import { useState, useRef, useEffect } from "react";

export default function ActionMenu({ actions }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="action-menu" ref={ref}>
      <div
        className="menu-trigger"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
      >
        ⋯
      </div>

      {open && (
        <div className="menu-dropdown">
          {actions.map((action, i) => {
            if (action.divider) {
              return <div key={i} className="menu-divider" />;
            }

            return (
              <div
                key={i}
                className={`menu-item ${action.danger ? "danger" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  action.onClick();
                }}
              >
                {action.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
