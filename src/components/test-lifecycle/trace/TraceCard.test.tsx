import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CARD } from "./fixtures";
import { TraceCard } from "./TraceCard";

describe("TraceCard", () => {
  it("links to the detail and shows the counts, the readiness and the test types", () => {
    render(<TraceCard card={CARD} />);
    expect(screen.getByRole("link", { name: /POS fisici/ })).toHaveAttribute(
      "href",
      "/test-lifecycle/tracciabilita/t1",
    );
    expect(screen.getByText("PFM-1")).toBeInTheDocument();
    expect(screen.getByText("BRD 14 · SRS 6")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("API 4")).toBeInTheDocument();
    expect(screen.queryByText("Da rivedere")).toBeNull();
  });

  it("shows the linked scopes as badges", () => {
    render(
      <TraceCard
        card={{
          ...CARD,
          contributing_scopes: [
            { id: "s1", code: "POS", name: "POS" },
            { id: "s2", code: "POSE2E", name: "POS e2e" },
          ],
        }}
      />,
    );
    const scopes = screen.getByRole("list", { name: "Ambiti collegati" });
    expect(scopes).toHaveTextContent("POS");
    expect(scopes).toHaveTextContent("POS e2e");
  });

  it("shows no scope badge without linked scopes", () => {
    render(<TraceCard card={CARD} />);
    expect(screen.queryByRole("list", { name: "Ambiti collegati" })).toBeNull();
  });

  it("shows a chip per initiative, collapsing the rest after three", () => {
    render(<TraceCard card={{ ...CARD, initiatives: ["PFM-1", "PFM-2", "PFM-3", "PFM-4", "PFM-5"] }} />);
    expect(screen.getByText("PFM-3")).toBeInTheDocument();
    expect(screen.queryByText("PFM-4")).toBeNull();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("shows no initiative chip when the test object has no requirements yet", () => {
    render(<TraceCard card={{ ...CARD, initiatives: [], brd_count: 0, srs_count: 0, readiness: null }} />);
    expect(screen.getByText("BRD 0 · SRS 0")).toBeInTheDocument();
    expect(screen.queryByText("PFM-1")).toBeNull();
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
