const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const rows = [
  { label: "P1", time: "08:00", cells: ["Math", "Science", "English", "History", "Math"] },
  { label: "P2", time: "09:00", cells: ["Math", "English", "Math", "ICT", "Science"] },
  { label: "P3", time: "10:15", cells: ["English", "Math", "Science", "Math", "English"] },
  { label: "P4", time: "11:15", cells: ["Science", "ICT", "Science", "English", "PE"] },
  { label: "P5", time: "12:15", cells: ["History", "PE", "Art", "Science", "Music"] },
];

export default function TimetableMockup() {
  return (
    <div className="relative">
      <div className="rounded-3xl border border-[#272727] bg-[#181818] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="caption-3 text-[#E8C468]">Published timetable</p>
            <p className="title-2 mt-1 text-[#F5F1E8]">Grade 10 A</p>
          </div>
          <span className="caption-4 rounded-lg border border-[#313131] bg-[#1F1F1F] px-3 py-2 text-[#C9C3B6]">
            Term 1 2027 · v3
          </span>
        </div>

        <div className="mt-4 overflow-hidden">
          <table className="w-full table-fixed border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="caption-5 w-10 text-left font-normal text-[#8F897C]">Time</th>
                {days.map((day) => (
                  <th key={day} className="caption-3 text-left text-[#A6A092]">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th className="caption-5 py-2 text-left align-top font-normal text-[#8F897C]">
                    <span className="block text-[#C9C3B6]">{row.label}</span>
                    <span className="block">{row.time}</span>
                  </th>
                  {row.cells.map((cell, index) => {
                    const isMath = cell === "Math";
                    return (
                      <td
                        key={`${row.label}-${days[index]}`}
                        className={`rounded-lg border p-1 align-middle ${
                          isMath
                            ? "border-[#4A4021] bg-[#2A2618] text-[#F1DFA8]"
                            : "border-[#313131] bg-[#1F1F1F] text-[#DAD5C9]"
                        }`}
                      >
                        <span className="caption-5 block truncate">{cell}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#272727] pt-4 sm:grid-cols-3">
          <div>
            <p className="caption-4 text-[#8F897C]">Snapshot</p>
            <p className="body-4 mt-1 text-[#F5F1E8]">Locked on publish</p>
          </div>
          <div>
            <p className="caption-4 text-[#8F897C]">Teacher load</p>
            <p className="body-4 mt-1 text-[#F5F1E8]">24 / 25 periods</p>
          </div>
          <div>
            <p className="caption-4 text-[#8F897C]">Rule check</p>
            <p className="body-4 mt-1 text-[#F5F1E8]">No clashes</p>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-6 left-4 hidden rounded-xl border border-[#313131] bg-[#1F1F1F] px-3 py-2 sm:block">
        <p className="caption-4 text-[#8F897C]">Class and teacher PDFs</p>
        <p className="body-5 mt-1 text-[#F5F1E8]">Ready to print</p>
      </div>
    </div>
  );
}
