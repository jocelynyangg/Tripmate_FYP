import { useEffect, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Modal, Button } from "@mui/material";
import { MdArrowBack, MdDelete } from "react-icons/md";

export default function RearrangeImagesModal({
    open,
    onClose,
    oldImages,
    files,
    setOldImages,
    setFiles,
}) {
    const [localImages, setLocalImages] = useState([]);

    useEffect(() => {
        if (!open) return;

        const oldImgs = oldImages.map(img => ({
            ...img,
            isOld: true,
            src: img.media_url,
            dndId: `old-${img.id}`
        }));

        const newImgs = files.map((file, index) => ({
            file,
            isOld: false,
            src: URL.createObjectURL(file),
            dndId: `new-${file.name}-${index}`
        }));

        setLocalImages([...oldImgs, ...newImgs]);

        return () => {
            newImgs.forEach(img => {
                if (img.src) URL.revokeObjectURL(img.src);
            });
        };
    }, [open, oldImages, files]);

    const handleDragEnd = (result) => {
        if (!result.destination) return;

        const reordered = Array.from(localImages);
        const [moved] = reordered.splice(result.source.index, 1);
        reordered.splice(result.destination.index, 0, moved);

        setLocalImages(reordered);
    };

    const handleRemove = (index) => {
        setLocalImages(prev => {
            const updated = [...prev];
            const removed = updated[index];

            // Cleanup object URL
            if (!removed.isOld && removed.src) {
                URL.revokeObjectURL(removed.src);
            }

            updated.splice(index, 1);
            return updated;
        });
    };

    const handleSave = () => {
        const newOldImages = localImages.filter(img => img.isOld);
        const newFiles = localImages
            .filter(img => !img.isOld)
            .map(img => img.file);

        setOldImages(newOldImages);
        setFiles(newFiles);
        onClose();
    };

    return (
        <Modal
            open={open}
            onClose={(e, reason) => {
                if (reason !== "backdropClick") onClose();
            }}
        >
            <div className="d-flex align-items-center justify-content-center">
                <div className="rearrange-images">
                    <div className="header">
                        <MdArrowBack onClick={onClose} />
                        <h3>Rearrange Images</h3>
                        <button className="text-button" onClick={handleSave}>Save</button>
                    </div>

                    <DragDropContext onDragEnd={handleDragEnd}>
                        <Droppable droppableId="images" direction="horizontal">
                            {(provided) => (
                                <div
                                    ref={provided.innerRef}
                                    {...provided.droppableProps}
                                    className="images-list"
                                    style={{
                                        display: "flex",
                                        gap: "10px",
                                        overflowX: "auto",
                                        paddingBottom: "10px"
                                    }}
                                >
                                    {localImages.map((img, index) => (
                                        <Draggable
                                            key={img.dndId}
                                            draggableId={img.dndId}
                                            index={index}
                                        >
                                            {(provided) => (
                                                <div
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    {...provided.dragHandleProps}
                                                    className="image-item"
                                                    style={{
                                                        width: "200px",
                                                        height: "200px",
                                                        borderRadius: "8px",
                                                        overflow: "hidden",
                                                        border: "1px solid #ddd",
                                                        flexShrink: 0,
                                                        position: "relative",
                                                        ...provided.draggableProps.style,
                                                        // position: "relative"
                                                    }}
                                                >
                                                    <button
                                                        className="remove-button"
                                                        onClick={() => handleRemove(index)}
                                                        title="Remove image"
                                                    >
                                                        <MdDelete />
                                                    </button>
                                                    <img
                                                        src={img.src}
                                                        alt=""
                                                        style={{
                                                            width: "100%",
                                                            height: "100%",
                                                            objectFit: "cover"
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </Draggable>
                                    ))}
                                    {provided.placeholder}
                                </div>
                            )}
                        </Droppable>
                    </DragDropContext>
                </div>
            </div>
        </Modal>
    );
}