import { useState, useEffect } from "react";


function MediaCarousel({ media = [], onEdit }) {
    const [index, setIndex] = useState(0);
    useEffect(() => {
        setIndex(0);
    }, [media.length]);

    console.log(media)
    if (!media.length) {
        return (
            <div className="media-empty" onClick={onEdit}>
                <span style={{ fontSize: 24 }}>📷</span>
                <p>Upload package images</p>
            </div>
        );
    }

    function next() {
        setIndex((prev) => (prev + 1) % media.length);
    }

    function prev() {
        setIndex((prev) => (prev - 1 + media.length) % media.length);
    }

    return (
    <div className="media-carousel-wrapper">

        {/* IMAGE */}
        <div className="media-carousel">
        <div
            className="carousel-track"
            style={{ transform: `translateX(-${index * 100}%)` }}
        >
            {media.map((item, i) => (
            <div className="carousel-slide" key={i}>
                {item.type === "video" ? (
                <video src={item.url} controls playsInline />
                ) : (
                <img src={item.url} alt="" />
                )}
            </div>
            ))}
        </div>

        {media.length > 1 && (
            <>
            <button className="carousel-btn left" onClick={prev}>‹</button>
            <button className="carousel-btn right" onClick={next}>›</button>
            </>
        )}
        </div>

        {/* DOTS BELOW */}
        {media.length > 1 && (
        <div className="carousel-dots outside">
            {media.map((_, i) => (
            <span
                key={i}
                className={`dot ${i === index ? "active" : ""}`}
                onClick={() => setIndex(i)}
            />
            ))}
        </div>
        )}

    </div>
    );
}

export default MediaCarousel;
