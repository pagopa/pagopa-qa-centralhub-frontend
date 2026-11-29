import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CARD } from "./fixtures";
import { TraceCard } from "./TraceCard";

describe("TraceCard", () => {
  it("links to the detail and shows the counts, the readiness and the test types", () => {
    render(<TraceCard card={CARD} />);
    expect(screen.getByRole("link", { name: /POS fisici/ })).toHaveAttribute(
      "href",
      "/test-lifecycle/tracciabilita/s1",
    );
    expect(screen.getByText("PFM-1")).toBeInTheDocument();
    expect(screen.getByText("BRD 14 · SRS 6")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("API 4")).toBeInTheDocument();
    expect(screen.queryByText("Da rivedere")).toBeNull();
  });

  it("flags findings and an unacknowledged synchronisation", () => {
    render(<TraceCard card={{ ...CARD, radar_count: 3 }} />);
    expect(screen.getByText("Da rivedere")).toBeInTheDocument();
    expect(screen.getByText("3 segnalazioni")).toBeInTheDocument();
  });

  it("flags a synchronisation nobody has looked at", () => {
    render(<TraceCard card={{ ...CARD, unacknowledged_sync: true }} />);
    expect(screen.getByText("Da rivedere")).toBeInTheDocument();
    expect(screen.getByText("Documento aggiornato")).toBeInTheDocument();
  });
});
