import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SYNC } from "./fixtures";
import { SyncDiffDialog } from "./SyncDiffDialog";

const props = { open: true, onClose: () => {}, canEdit: true };

describe("SyncDiffDialog", () => {
  it("lists what was added, changed and removed", () => {
    render(<SyncDiffDialog {...props} syncs={[SYNC]} onAcknowledge={() => {}} />);
    expect(screen.getByText("PFM-1_BRD_05")).toBeInTheDocument();
    expect(screen.getByText("PFM-1_BRD_02")).toBeInTheDocument();
    expect(screen.getByText("Monitoraggio")).toBeInTheDocument();
    expect(screen.getByText("Monitoraggio v2")).toBeInTheDocument();
    expect(screen.getByText("PFM-1_BRD_09")).toBeInTheDocument();
  });

  it("merges every open synchronisation and acknowledges all of them", async () => {
    const onAcknowledge = vi.fn();
    const other = { ...SYNC, id: "sync2", diff: { added: ["PFM-1_SRS_01"], changed: [], removed: [] } };
    render(<SyncDiffDialog {...props} syncs={[SYNC, other]} onAcknowledge={onAcknowledge} />);
    expect(screen.getByText("PFM-1_SRS_01")).toBeInTheDocument();
    expect(screen.getByText("PFM-1_BRD_05")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Segna come visto" }));
    expect(onAcknowledge).toHaveBeenCalledWith(["sync1", "sync2"]);
  });

  it("shows the changes but no acknowledge button to people who cannot edit", () => {
    render(<SyncDiffDialog {...props} canEdit={false} syncs={[SYNC]} onAcknowledge={() => {}} />);
    expect(screen.getByText("PFM-1_BRD_05")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Segna come visto" })).toBeNull();
  });

  it("shows the warnings of the import", () => {
    render(
      <SyncDiffDialog
        {...props}
        syncs={[{ ...SYNC, warnings: ["PFM-1_SRS_03: importanza non riconosciuta «Boh»"] }]}
        onAcknowledge={() => {}}
      />,
    );
    expect(screen.getByText(/importanza non riconosciuta/)).toBeInTheDocument();
  });
});
