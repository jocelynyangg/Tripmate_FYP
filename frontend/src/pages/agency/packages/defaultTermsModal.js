import { useEffect, useState } from "react";
import axios from "axios";
import { MdEdit, MdClose } from "react-icons/md";
import "../../../styles/defaultTermsModal.css";

import {
  DndContext,
  closestCenter
} from "@dnd-kit/core";

import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

axios.defaults.withCredentials = true;

/* ======================
   SORTABLE TERM CARD
====================== */
function SortableTermCard({
  term,
  index,
  editingId,
  setEditingId,
  updateTerm,
  deleteTerm
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition
  } = useSortable({ id: term.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <div ref={setNodeRef} style={style} className="terms-card">
      <div className="drag-rail" {...attributes} {...listeners} />

      <div className="terms-card-content">
        <div className="terms-card-header">
          <h4>{index + 1}. {term.title || "Untitled section"}</h4>

          <div className="card-actions">
            <button
              className="icon-btn"
              onClick={() => setEditingId(term.id)}
            >
              <MdEdit />
            </button>

            <button
              className="icon-btn delete"
              onClick={() => deleteTerm(term.id)}
            >
              <MdClose />
            </button>
          </div>
        </div>

        {editingId === term.id ? (
          <>
            <input
              className="terms-title-input"
              value={term.title}
              onChange={e => updateTerm(term.id, "title", e.target.value)}
            />

            <textarea
              className="terms-textarea"
              value={term.text}
              onChange={e => updateTerm(term.id, "text", e.target.value)}
            />
          </>
        ) : (
          <p>{term.text || "—"}</p>
        )}
      </div>
    </div>
  );
}

/* ======================
   DEFAULT TERMS
====================== */
const DEFAULT_TERMS = [
  {
    id: "1",
    title: "Booking & Confirmation",
    text: "All bookings are subject to availability and confirmation by the travel agency."
  },
  {
    id: "2",
    title: "Payment Policy",
    text: "Payment methods and deadlines will be communicated upon confirmation."
  },
  {
    id: "3",
    title: "Cancellation & Refund Policy",
    text: "Cancellation and refund policies vary by package and supplier."
  }
];

/* ======================
   MAIN MODAL
====================== */
export default function DefaultTermsModal({ onClose }) {
  const [terms, setTerms] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTerms = async () => {
      try {
        const res = await axios.get("/agency/terms");
        setTerms(res.data?.sections?.length ? res.data.sections : DEFAULT_TERMS);
      } catch {
        setTerms(DEFAULT_TERMS);
      } finally {
        setLoading(false);
      }
    };

    loadTerms();
  }, []);

  function updateTerm(id, field, value) {
    setTerms(prev =>
      prev.map(t => (t.id === id ? { ...t, [field]: value } : t))
    );
  }

  function addTerm() {
    setTerms(prev => [...prev, { id: crypto.randomUUID(), title: "", text: "" }]);
    setEditingId(null);
  }

  function deleteTerm(id) {
    setTerms(prev => prev.filter(t => t.id !== id));
  }

  async function saveTerms() {
    try {
      await axios.post("/agency/terms", {
        content: { sections: terms }
      });
      onClose();
    } catch {
      alert("Failed to save terms");
    }
  }

  if (loading) {
    return (
      <div className="modal-backdrop default-terms-modal">
        <div className="modal-container">
          <p>Loading terms...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop default-terms-modal">
      <div className="modal-container">

        <div className="modal-header">
          <div>
            <h3>Terms and Conditions</h3>
            <p className="sub-text">Default terms applied to all packages</p>
          </div>

          <div className="header-actions">
            <button className="primary-button mt-0" onClick={saveTerms}>
              Save Changes
            </button>

            <button className="text-button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>

        <div className="modal-content">
          <DndContext
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              setTerms(prev => {
                const oldIndex = prev.findIndex(t => t.id === active.id);
                const newIndex = prev.findIndex(t => t.id === over.id);
                return arrayMove(prev, oldIndex, newIndex);
              });
            }}
          >
            <SortableContext
              items={terms.map(t => t.id)}
              strategy={verticalListSortingStrategy}
            >
              {terms.map((term, index) => (
                <SortableTermCard
                  key={term.id}
                  term={term}
                  index={index}
                  editingId={editingId}
                  setEditingId={setEditingId}
                  updateTerm={updateTerm}
                  deleteTerm={deleteTerm}
                />
              ))}
            </SortableContext>
          </DndContext>

          <button
            className="add-term-row"
            onClick={addTerm}
            type="button"
          >
            <span className="add-circle">+</span>
            <span className="add-hint">Add section</span>
          </button>


        </div>

      </div>
    </div>
  );
}
