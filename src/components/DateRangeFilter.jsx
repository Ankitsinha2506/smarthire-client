import React from 'react';
import {rangeOptions} from '../dateRanges';

export default function DateRangeFilter({value,onChange}) {
  return <div className="period-selector" role="group" aria-label="Date range">
    {rangeOptions.map(([key,label])=><button key={key} type="button" aria-pressed={value===key} onClick={()=>onChange(key)}>{label}</button>)}
  </div>;
}
