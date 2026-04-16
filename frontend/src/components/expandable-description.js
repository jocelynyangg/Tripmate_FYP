import { useState } from "react";

export function ParseText(text) {
        if (!text) return null;
        const regex = /(https?:\/\/[^\s]+|@\w+)/g;

        return text?.split(regex).map((word, index) => {
            if (word.startsWith("https://") || word.startsWith("http://")) {
                return (
                    <a
                        key={index}
                        href={word}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link"
                    >
                        {word}{" "}
                    </a>
                );
            }

            if (word.startsWith("@")) {
                return (
                    <span key={index} className="mention">
                        {word}
                    </span>
                );
            }

            return <span key={index} className="caption">{word}</span>;
        });
    };

export default function ExpandableDescription({ text }) {
    const maxLength = 90;
    const [isExpanded, setIsExpanded] = useState(false);
    if (!text) return null;

    const isLongText = text.length > maxLength;
    const displayText = (isLongText && !isExpanded)
        ? text.substring(0, maxLength).trim() + "..."
        : text;

    return (
        <p className="description">
            {ParseText(displayText)}
            {isLongText && (
                <span
                    className="show-more-btn"
                    onClick={() => setIsExpanded(!isExpanded)}
                    style={{
                        color: "#808185",
                        cursor: "pointer",
                        marginLeft: "5px",
                        fontWeight: "600"
                    }}
                >
                    {isExpanded ? "" : " Show more"}
                </span>
            )}
        </p>
    );
};