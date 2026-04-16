
export default function Modal({ open, onClose, children }) {
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
      }}
      onClick={onClose}          // click outside closes
    >
      <div
        onClick={(e) => e.stopPropagation()}  // don't close when clicking inside
        style={{
          background: "white",
          width: "90%",
          maxWidth: "900px",
          maxHeight: "90vh",
          overflowY: "auto",
          borderRadius: "12px",
          padding: "1rem",
        }}
      >
        {children}
      </div>
    </div>
  );
}
