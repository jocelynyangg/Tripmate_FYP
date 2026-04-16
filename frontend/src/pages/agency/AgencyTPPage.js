import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MdDescription, MdAdd } from "react-icons/md";
import CreatePackageModal from "./packages/createpackageModal";
import DefaultTermsModal from "./packages/defaultTermsModal";
import "../../styles/agencyTPPage.css";
import TravelPackageCard from "../../components/TravelPackageCard";
import axios from "axios";

axios.defaults.withCredentials = true;


/* ================================
   INTERNAL HELPER COMPONENT
================================ */
function PackageSection({
  title,
  packages,
  onEdit,
  onView,
  actionsFor,
  emptyText = "No packages yet"
}) {
  return (
    <section className="package-section-card">
      <div className="section-header">
        <h3>{title}</h3>
      </div>

      {packages.length === 0 ? (
        <div className="empty-section">
          <p>{emptyText}</p>
        </div>
      ) : (
        <div className="package-grid">
          {packages.map(pkg => (
            <div className="agency-card-container" key={pkg.id}>
              <TravelPackageCard
                pkg={pkg}
                showStatus
                onClick={
                  pkg.status === "draft" || !onView
                    ? undefined
                    : () => onView(pkg)
                }
                actions={actionsFor(pkg)}
              />

            </div>
          ))}

        </div>

      )}
    </section>
  );
}


/* ================================
   MAIN PAGE
================================ */
export default function AgencyTPPage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [openCreate, setOpenCreate] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [openTerms, setOpenTerms] = useState(false);

  const navigate = useNavigate();

  const draftPackages = packages.filter(p => p.status === "draft");
  const listedPackages = packages.filter(p => p.status === "listed");
  const unlistedPackages = packages.filter(p => p.status === "unlisted");
  const handleEdit = (pkg) => {
    setEditingPackage(pkg);
    setOpenCreate(true);
  };

  const handleView = (pkg) => {
    navigate(`/packages/${pkg.id}`);
  };



  /* ================================
     FETCH PACKAGES
  ================================ */
  useEffect(() => {
    axios
      .get("/packages")
      .then(res => {
        setPackages(res.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const refreshPackages = async () => {
    const res = await axios.get("/packages");
    setPackages(res.data);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this package permanently?")) return;

    await axios.delete(`/package/${id}`);

    setPackages(p => p.filter(x => x.id !== id));
  };

  /* ================================
     ACTION CONFIGS
  ================================ */
  // const commonViewAction = (pkg) => ({
  //   label: "View",
  //   onClick: () => navigate(`/packages/${pkg.id}`)
  // });

  return (
    <>
      <div className="agency-tp-page">
        <div className="agency-layout">
          {/* HEADER */}
          <div className="page-header">
            <div>
              <h2>Travel Packages</h2>
              <p className="page-subtitle">
                Manage your published, draft & unlisted travel packages
              </p>
            </div>

            <div className="header-actions">
              <button
                className="secondary-button with-icon"
                onClick={() => setOpenTerms(true)}
              >
                <MdDescription size={16} />
                <span>Edit Terms</span>
              </button>


              <button
                className="primary-button mt-0"
                onClick={() => {
                  setEditingPackage(null);
                  setOpenCreate(true);
                }}
              >
                <MdAdd size={16} />
                <span>Create Package</span>
              </button>

            </div>
          </div>

          {/* SUMMARY */}
          <div className="package-summary">
            <div className="summary-item draft">
              <span className="summary-count">{draftPackages.length}</span>
              <span className="summary-label">Draft</span>
            </div>

            <div className="summary-item listed">
              <span className="summary-count">{listedPackages.length}</span>
              <span className="summary-label">Listed</span>
            </div>

            <div className="summary-item unlisted">
              <span className="summary-count">{unlistedPackages.length}</span>
              <span className="summary-label">Unlisted</span>
            </div>
          </div>


          {loading && <p>Loading packages...</p>}

          {/* PUBLIC */}
          <PackageSection
            title="Listed Packages"
            packages={listedPackages}
            onEdit={handleEdit}
            onView={handleView}
            actionsFor={(pkg) => [
              {
                label: "Edit",
                onClick: () => handleEdit(pkg)
              },
              {
                label: "View",
                onClick: () => handleView(pkg)
              },
              { divider: true },
              {
                label: "Unlist",
                onClick: async () => {
                  await axios.patch(
                    `/package/${pkg.id}/visibility`,
                    { status: "unlisted" }
                  );
                  refreshPackages();
                }
              },
              {
                label: "Delete",
                danger: true,
                onClick: () => handleDelete(pkg.id)
              }
            ]}
          />



          {/* UNLISTED */}
          <PackageSection
            title="Unlisted Packages"
            packages={unlistedPackages}
            onEdit={handleEdit}
            onView={handleView}
            actionsFor={(pkg) => [
              {
                label: "Edit",
                onClick: () => handleEdit(pkg)
              },
              {
                label: "List",
                onClick: async () => {
                  await axios.patch(
                    `/package/${pkg.id}/visibility`,
                    { status: "listed" }
                  );
                  refreshPackages();
                }
              },
              { divider: true },
              {
                label: "Delete",
                danger: true,
                onClick: () => handleDelete(pkg.id)
              }
            ]}
          />
          {/* DRAFT */}
          <PackageSection
            title="Draft Packages"
            packages={draftPackages}
            onEdit={handleEdit}
            actionsFor={(pkg) => [
              {
                label: "Edit",
                onClick: () => handleEdit(pkg)
              },
              { divider: true },
              {
                label: "Delete",
                danger: true,
                onClick: () => handleDelete(pkg.id)
              }
            ]}
          />
        </div>
      </div>


      {/* MODALS */}
      {openCreate && (
        <CreatePackageModal
          initialData={editingPackage}
          onClose={() => {
            setOpenCreate(false);
            setEditingPackage(null);
            refreshPackages();
          }}
        />
      )}

      {openTerms && (
        <DefaultTermsModal onClose={() => setOpenTerms(false)} />
      )}
    </>
  );
}
