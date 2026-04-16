import { DatePicker } from 'antd';
import { useRef, useState } from 'react';
import { MdOutlineCalendarMonth } from 'react-icons/md';

export default function CustomDatePicker({ onValueChange }) {
    const [dates, setDates] = useState([]);

    const handleClick = (val) => {
        setDates(val);
        onValueChange(val); // Send value to parent
    };
    // return (
    //     <div className="date-chip">
    //         <MdOutlineCalendarMonth /> 
    //         <span>Add trip dates</span>
    //     </div>
    // )
    return (
        <div className="date-picker">
            <DatePicker.RangePicker
                value={dates}
                onChange={(val) => handleClick(val)}
                placeholder={['Trip Start', 'Trip End']}
            />
        </div>

    )
}