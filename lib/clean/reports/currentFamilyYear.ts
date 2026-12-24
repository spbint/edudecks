type Year = {startsOn:string; endsOn:string; timeZone?:string|null};

// Calendar dates belong to the family year even when the device is elsewhere.
export function currentFamilyYear<T extends Year>(years:T[], now = new Date()): T | null {
  const matches = years.filter(year => {
    if (!year.timeZone) return false;
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone:year.timeZone, year:"numeric", month:"2-digit", day:"2-digit",
      }).formatToParts(now);
      const date = ["year","month","day"].map(key => parts.find(p => p.type === key)?.value).join("-");
      return year.startsOn <= date && date <= year.endsOn;
    } catch { return false; }
  });
  return matches.length === 1 ? matches[0] : null;
}
