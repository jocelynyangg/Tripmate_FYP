import { MdError } from "react-icons/md";

export default function ErrorPage({ message }) {
    return (
        <div className="error-container">
            <p className="error-message">
                <MdError color="#e23e57" fontSize={30} />
                {message}
            </p>
        </div>
    )
}