import { MdFacebook, MdOutlineEmail } from "react-icons/md";

export default function Footer() {
    return (
        <div className="footer">
            <div className="row">
                <div className="col-lg-3 col-md-5 col-12">
                    <div className="logo-container">
                        <img src="/images/logo-icon.png" className="logo-icon" alt="logo" />
                        <p className="logo-name">tripmate</p>
                    </div>
                    <div className="social-media">
                        <MdFacebook />
                        <MdOutlineEmail onClick={() => window.location.href="mailto:tripmatefyp@gmail.com"} />
                    </div>
                </div>

                <div className="col-lg-3 col-md-5 col-12">
                </div>
                <div className="col-lg-3 col-md-5 col-12">
                    <p>TripMate</p>
                    <ul>
                        <li>Plan Trip</li>
                        <li>Travel Guide</li>
                        <li>Documentation</li>
                        <li>Terms and Conditions</li>
                        <li>Privacy Terms</li>
                        <li>Contact Us</li>
                    </ul>
                </div>
                <div className="col-lg-3 col-md-5 col-12">
                    <p>Features</p>
                    <ul>
                        <li>Collaboration</li>
                        <li>Smart Route</li>
                        <li>Travel Guides</li>
                        <li>Upload Multimedia</li>
                        <li>Question and Answer System</li>
                        <li>Automated Trip Timeline or Slideshow</li>
                    </ul>
                </div>
            </div>
        </div>
    )
}