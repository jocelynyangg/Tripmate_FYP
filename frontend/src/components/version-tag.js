import packageInfo from "../../package.json";

export default function VersionTag() {
    return (
        <div className="tag">
            v{packageInfo.version}
        </div>
    )
}