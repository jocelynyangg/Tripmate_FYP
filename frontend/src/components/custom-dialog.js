import { Dialog, DialogContent } from "@mui/material";
import { MdArrowBack, MdClose } from "react-icons/md";

export default function CustomDialog({ open, onClose, onSuccess, headerText = "", specialAction = null, children, maxWidth = "sm", closeIcon = false, disableSubmit = false }) {
    return (
        <Dialog
            fullWidth
            maxWidth={maxWidth}
            open={open}
            onClose={onClose}
        >
            <DialogContent
                className="d-grid"
                sx={{
                    padding: 0
                }}
            >
                {closeIcon &&
                    <div className="dialog-header">
                        <span></span>
                        {headerText !== "" && (
                            <span className="header-text">{headerText}</span>
                        )}
                        <MdClose fontSize={20} className="close-dialog-icon" onClick={onClose} />
                    </div>
                }
                {specialAction &&
                    <div className="dialog-header special">
                        <MdArrowBack onClick={onClose} />
                        {headerText !== "" && (
                            <span className="header-text">{headerText}</span>
                        )}
                        <button className="text-button" onClick={onSuccess} disabled={disableSubmit}>{specialAction.action}</button>
                    </div>
                }
                {children}
            </DialogContent>
        </Dialog>
    );
};
