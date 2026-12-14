import { formatTimestampToDDMMYYYYHHMMSS } from "../../utils/paletizationUtils";

function EventLogCard({ paletizationLog }) {
  return (
    <div className="w-full sm:w-1/3">
      <section
        style={{ height: "245px", overflowY: "scroll" }}
        className="inline-block align-bottom rounded-lg border border-slate-200 text-left mb-4 w-full sm:my-4"
      >
        <div className="bg-white p-5">
          <h3 className="bg-white text-md font-medium text-gray">
            Log de eventos
          </h3>
          <div
            className="bg-white text-sm text-black"
            style={{ maxHeight: "450px", overflowY: "auto" }}
          >
            {paletizationLog
              .slice()
              .reverse()
              .map((event, index) => (
                <p
                  key={index}
                  style={{ fontWeight: index === 0 ? "bold" : "normal" }}
                >
                  <span style={{ color: "green" }}>
                    {formatTimestampToDDMMYYYYHHMMSS(event.timestamp)}
                  </span>{" "}
                  - {event.text}{" "}
                </p>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default EventLogCard;
