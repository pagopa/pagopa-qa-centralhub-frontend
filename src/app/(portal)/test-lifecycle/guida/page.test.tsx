import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import Page from "./page";

const TABS = ["Panoramica", "Progettazione", "Git", "Jira", "NRT", "Tracciabilità", "Migrazione", "Domande frequenti"];

const SECTIONS: [string, string[]][] = [
  ["Panoramica", ["Il processo in breve", "Chi fa cosa"]],
  ["Progettazione", ["1. Preparare l'ambito", "2. Progettare la feature", "Importa da Git", "Rinominare ambiti e spostare feature", "3. Review"]],
  ["Git", ["4. PR e merge su GitHub", "5. Modifiche fatte direttamente su Git", "6. Riaprire e riallineare", "Anomalie"]],
  ["Jira", ["Jira"]],
  ["NRT", ["Come una feature si collega agli NRT"]],
  ["Tracciabilità", ["Tracciabilità dei requisiti", "Come si calcolano copertura e percentuale"]],
  ["Migrazione", ["Migrazione da Confluence", "Il pannello \"Tag trovati nei feature file\""]],
  ["Domande frequenti", ["Domande frequenti"]],
];

describe("test lifecycle guide", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("groups the guide in tabs and opens the overview with the process diagram", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: "Guida al Test Lifecycle" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(TABS);
    expect(screen.getByRole("img", { name: /Diagramma del ciclo di vita/ })).toBeInTheDocument();
  });

  it("shows the two backward arrows in the process diagram", () => {
    render(<Page />);
    const diagram = screen.getByRole("img", { name: /Diagramma del ciclo di vita/ });
    expect(within(diagram).getByText("← Ritira")).toBeInTheDocument();
    expect(within(diagram).getByText("← Riporta")).toBeInTheDocument();
  });

  it("keeps the backward labels clear of the Jira tag under Bozza", () => {
    render(<Page />);
    const diagram = screen.getByRole("img", { name: /Diagramma del ciclo di vita/ });
    const label = within(diagram).getByText("← Ritira");
    // the tag ends at x=170: the label starts to its right instead of being centred on the gap
    expect(label).toHaveAttribute("text-anchor", "start");
    expect(Number(label.getAttribute("x"))).toBeGreaterThanOrEqual(172);
  });

  it("explains how to go back and what happens to the open PR", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Progettazione" }));
    expect(screen.getByText("Ritira in bozza")).toBeInTheDocument();
    const withdrawApproval = screen.getByText("Riporta in review").closest("li")!;
    expect(withdrawApproval).toHaveTextContent("resta aperta");
    expect(withdrawApproval).toHaveTextContent("non mergiarla");
  });

  it.each(SECTIONS)("shows the %s sections", async (tab, headings) => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: tab }));
    for (const title of headings) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
  });

  it("explains the working branch on import and no longer a cleanup PR", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Progettazione" }));
    const section = screen.getByRole("heading", { level: 2, name: "Importa da Git" }).closest("section") ?? document.body;
    expect(section).toHaveTextContent(/branch di lavoro/i);
    expect(document.body).not.toHaveTextContent(/PR di pulizia/i);
  });

  it("explains Salva tutti, the choice when the repository changed and the Riapri popup", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Git" }));
    const section = screen.getByRole("heading", { level: 2, name: "6. Riaprire e riallineare" }).closest("section") ?? document.body;
    expect(section).toHaveTextContent("Salva tutti");
    expect(section).toHaveTextContent(/Accetta la versione del repo/);
    expect(section).toHaveTextContent(/Sovrascrivi il repo/);
    expect(section).toHaveTextContent(/nome del branch/i);
  });

  it("explains renaming scopes, moving features and the adaptation limit", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Progettazione" }));
    const section = screen.getByRole("heading", { level: 2, name: "Rinominare ambiti e spostare feature" }).closest("section") ?? document.body;
    expect(section).toHaveTextContent(/Sposta in/);
    expect(section).toHaveTextContent(/codice, il numero e i tag/);
    expect(section).toHaveTextContent(/già su main/);
    expect(section).toHaveTextContent(/PR di allineamento/);
  });

  it("explains the NRT link with an example flow and updates the address", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "NRT" }));
    const flow = screen.getByRole("list", { name: /lo scenario 01 di FEAT_011_FdR3/ });
    const steps = within(flow).getAllByRole("listitem");
    expect(steps).toHaveLength(6);
    expect(steps[2]).toHaveTextContent("tag = FDR3_011_01");
    expect(window.location.hash).toBe("#nrt");
  });

  it("opens the tab named in the address", () => {
    window.history.replaceState(null, "", "#migrazione");
    render(<Page />);
    expect(screen.getByRole("heading", { level: 2, name: "Migrazione da Confluence" })).toBeInTheDocument();
  });

  it("links back to the module and, in the Git tab, to the issues page", async () => {
    render(<Page />);
    expect(screen.getAllByRole("link", { name: /Test Lifecycle/ })[0]).toHaveAttribute("href", "/test-lifecycle");
    await userEvent.click(screen.getByRole("tab", { name: "Git" }));
    expect(screen.getByRole("link", { name: "pagina Anomalie" })).toHaveAttribute("href", "/test-lifecycle/anomalie");
  });

  it("explains the requirement tag, the coverage rules and the sync", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Tracciabilità" }));
    const overview = screen.getByRole("heading", { level: 2, name: "Tracciabilità dei requisiti" }).closest("section") ?? document.body;
    expect(overview).toHaveTextContent("@PFM-1_BRD_03");
    expect(overview).toHaveTextContent(/test object/i);
    const rules = screen.getByRole("heading", { level: 2, name: "Come si calcolano copertura e percentuale" }).closest("section") ?? document.body;
    expect(rules).toHaveTextContent(/@skip/);
    expect(rules).toHaveTextContent(/non eseguit/i);
    expect(rules).toHaveTextContent(/pubblicat/i);
    expect(document.body).toHaveTextContent(/Sincronizza/);
  });

  it("explains test objects, that several scopes share one, and that initiatives come from the documents", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Tracciabilità" }));
    const overview = screen.getByRole("heading", { level: 2, name: "Tracciabilità dei requisiti" }).closest("section") ?? document.body;
    expect(overview).toHaveTextContent("Ambiti collegati");
    expect(overview).toHaveTextContent("Esiti da");
    expect(overview).toHaveTextContent(/requisiti vengono dai documenti/);
    expect(overview).not.toHaveTextContent("Suite dei risultati");
    expect(overview).toHaveTextContent(/e2e/i);
    expect(overview).toHaveTextContent(/iniziativ[ae] .* document/i);
    expect(overview).not.toHaveTextContent(/prefisso requisiti/i);
    expect(overview).not.toHaveTextContent("Iniziativa di tracciabilità");
  });

  it("explains that the percentage comes from the latest run only", async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole("tab", { name: "Tracciabilità" }));
    const rules = screen.getByRole("heading", { level: 2, name: "Come si calcolano copertura e percentuale" }).closest("section") ?? document.body;
    expect(rules).toHaveTextContent(/solo.*ultima run/i);
    expect(rules).toHaveTextContent(/tipo di test/i);
  });
});

