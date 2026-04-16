import { Avatar } from "@mui/material";
import { useState } from "react";

export default function ImageCarouselSlide({ content }) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const itemsPerPage = 3;

    const totalItems = content.length;

    const visibleItems = (Array.isArray(content) ? content : []).slice(currentIndex, currentIndex + itemsPerPage);

    const handlePrev = () => {
        setCurrentIndex((prev) => Math.max(prev - itemsPerPage, 0));
    };

    const handleNext = () => {
        setCurrentIndex((prev) =>
            Math.min(prev + itemsPerPage, totalItems - itemsPerPage)
        );
    };

    return (
        <div className="carousel-wrapper">
            {/* Carousel container holds slides and arrows */}
            <div className="carousel-container">
                <button
                    className="arrow prev-arrow"
                    onClick={handlePrev}
                    disabled={currentIndex === 0}
                >&#10094;
                </button>

                <div className="carousel row">
                    {visibleItems.map((item, idx) => (
                        <div className="carousel-slide col-xl-4 col-lg-6 col-md-6 col-12" key={idx}>
                            <img
                                src={item.image || "https://via.placeholder.com/500x300?text=No+Image"}
                                alt={item.title}
                                className="card-image"
                            />
                            <p className="title">{item.title}</p>
                            <p className="description">{item.description}</p>
                            <div className="d-flex align-items-center mt-2">
                                <Avatar src="/images/logo-icon.png" sx={{ width: '30px', height: '30px', marginRight: '7px' }} />
                                <span className="username">{item.author}</span>
                            </div>

                        </div>
                    ))}
                </div>

                <button
                    className="arrow next-arrow"
                    onClick={handleNext}
                    disabled={currentIndex + itemsPerPage >= totalItems}>
                    &#10095;
                </button>
            </div>
        </div>

    );
}