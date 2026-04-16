import { MdArrowOutward } from "react-icons/md";

export default function ProjectDocument() {
    const openShareFolder = () => {
        window.open('https://drive.google.com/drive/folders/1P2mW2di83t8Mp0TdMKzS3MSC1N-17Hoi?usp=sharing', '_blank');
    }
    return (
        <div>
            <div className="main">
                <h3 className="mt-4">TripMate Documentation</h3>
                <p>FYP Group ID: FYP-25-S4-36P</p>
                <div className="document-main">
                    <h5>Overview</h5>
                    <b>Proposed Project: TripMate - A Multimedia Trip Planning and Visualization Application </b>
                    <p>
                        TripMate is a web-based application aimed to revolutionize the way
                        people plan, document, and reflect on their trips. Users can enter the sites they
                        wish to visit, and the application will generate an optimized travel plan based
                        on the minimum distance to be traveled. The app will visualize this plan on
                        Google Maps. Additionally, users can upload or take photos during the trip
                        and associate them with particular sites or legs of the journey. The application
                        will allow an automated slideshow view of the trip later on. Users can also ask
                        questions about the trip and get information about the sites they are planning
                        to visit or have visited.
                    </p>
                    <div className="small-divider"></div>
                    <h5>Introduction</h5>
                    <p>
                        With the increasing use of digital, travel applications has transformed how people plan and share their journeys.
                        However, most existing platforms focus on a single aspect of travel such as route display, journaling or collaboration
                        resulting in fragmented and inefficient user experiences. Users often need to switch between multiple applications to
                        plan routes, record memories and share their trips. To address these limitations, this proposal introduces TripMate,
                        a web-based travel planning and documentation system that integrates trip planning, multimedia journaling and collaboration
                        into one platform. <br /> <br />
                        The objective of this project is to provide users with a unified solution for optimized route planning,
                        geotagged multimedia uploads, automated trip visualization and interactive sharing features. By combining these capabilities,
                        TripMate aims to enhance convenience, engagement and personalization in travel experiences.
                    </p>
                    <div className="small-divider"></div>
                    <table className="document-table">
                        <thead>
                            <tr>
                                <th colSpan={4} className="text-center">Team Members</th>
                            </tr>
                            <tr>
                                <th>Name</th>
                                <th>UOW ID</th>
                                <th>SIM Email</th>
                                <th>Role</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Irene Phang Xin Ping (Leader)</td>
                                <td>8865176</td>
                                <td>ixpphang001@mymail.sim.edu.sg</td>
                                <td>Project Leader / UI & UX Designer / Full-Stack Developer</td>
                            </tr>
                            <tr>
                                <td>Jocelyn Yang Jia Sin</td>
                                <td>8876150</td>
                                <td>jjsyang001@mymail.sim.edu.sg</td>
                                <td>UI & UX Designer / Full-Stack Developer</td>
                            </tr>
                            <tr>
                                <td>Wee Wei Liang Ivan</td>
                                <td>9182639</td>
                                <td>wliwee001@mymail.sim.edu.sg</td>
                                <td>UI & UX Designer / Full-Stack Developer</td>
                            </tr>
                            <tr>
                                <td>Oh Kai Ferng, Douglas</td>
                                <td>8750452</td>
                                <td>kfdoh001@mymail.sim.edu.sg</td>
                                <td>Software Developer</td>
                            </tr>
                            <tr>
                                <td>Rafael Kamil</td>
                                <td>9089445</td>
                                <td>kamil005@mymail.sim.edu.sg</td>
                                <td>Software Developer</td>
                            </tr>
                        </tbody>
                    </table>

                    <div className="divider"></div>
                    <h5>Admintrative Updates</h5>
                    <p>Click to open our Adminstrative Update share folder.</p>
                    <button className="primary-button mt-2" onClick={openShareFolder}>
                        Open Folder <MdArrowOutward />
                    </button>
                    <div className="divider"></div>
                    <h5>Marketing Tool</h5>
                    <p>TripMate 1 minute Advertisement Video</p>
                    <video className="advertisement-video" controls>
                        <source src="https://res.cloudinary.com/dfhovizgn/video/upload/v1771056064/1_min_VIDEO_no_sound_uyhgdq.mp4" alt="1 minute advertising video" />
                    </video>
                </div>
            </div>


        </div>
    )
}