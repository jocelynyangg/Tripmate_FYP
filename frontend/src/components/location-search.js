import { useEffect, useRef } from "react";
import { getCode } from "country-list";
import { TextField } from "@mui/material";

export default function LocationSearch({ onSelect, country }) {
    const inputRef = useRef();

    useEffect(() => {
        const code = getCode(country);
        const autocomplete = new window.google.maps.places.Autocomplete(
            inputRef.current,
            {
                types: ["establishment"],
                componentRestrictions: { country: code }, // optional
            }
        );

        const listener = autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            onSelect(place);
        });

        return () => {
            window.google.maps.event.removeListener(listener);
        };
    }, []);

    return (
        <>
            {/* <TextField ref={inputRef} /> */}
            <input ref={inputRef} placeholder="Enter location" />
        </>
    );
}
