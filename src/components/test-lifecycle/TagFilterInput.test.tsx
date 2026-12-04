import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAG_FILTER_DELAY_MS, TagFilterInput, parseTags } from "./TagFilterInput";

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlCategoryTags: () => ({ data: ["e2e", "smoke", "runnable"] }),
}));

const input = () => screen.getByLabelText("Tag");
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
const key = (k: string) => fireEvent.keyDown(input(), { key: k });
const wait = () => act(() => vi.advanceTimersByTime(TAG_FILTER_DELAY_MS));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("TagFilterInput", () => {
  it("filters while typing, once the typing pauses", () => {
    const onChange = vi.fn();
    render(<TagFilterInput value={undefined} onChange={onChange} />);
    type("e2");
    type("e2e");
    expect(onChange).not.toHaveBeenCalled();
    wait();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith("e2e");
  });

  it("turns the tag into a chip with Enter or a comma, and filters at once", () => {
    const onChange = vi.fn();
    render(<TagFilterInput value={undefined} onChange={onChange} />);
    type("@e2e");
    key("Enter");
    expect(onChange).toHaveBeenLastCalledWith("e2e");
    expect(screen.getByText("@e2e")).toBeInTheDocument();
    expect(input()).toHaveValue("");
    type("smoke,run");
    expect(onChange).toHaveBeenLastCalledWith("e2e,smoke");
    expect(input()).toHaveValue("run");
    wait();
    expect(onChange).toHaveBeenLastCalledWith("e2e,smoke,run");
  });

  it("removes a chip with its button or Backspace on the empty field", () => {
    const onChange = vi.fn();
    render(<TagFilterInput value="e2e,smoke" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Togli il filtro @e2e" }));
    expect(onChange).toHaveBeenLastCalledWith("smoke");
    key("Backspace");
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(screen.queryByText("@smoke")).not.toBeInTheDocument();
  });

  it("clears every tag at once", () => {
    const onChange = vi.fn();
    render(<TagFilterInput value="e2e" onChange={onChange} />);
    type("smo");
    fireEvent.click(screen.getByRole("button", { name: "Togli tutti i filtri sui tag" }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(input()).toHaveValue("");
    wait();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("does not repeat a filter already applied", () => {
    const onChange = vi.fn();
    render(<TagFilterInput value="e2e" onChange={onChange} />);
    wait();
    type("e2e");
    key("Enter");
    wait();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("suggests the tags in use that are not chips yet", () => {
    const { container } = render(<TagFilterInput value="e2e" onChange={vi.fn()} />);
    const options = [...container.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"));
    expect(options).toEqual(["smoke", "runnable"]);
  });

  it("parses the filter value", () => {
    expect(parseTags(" @e2e, ,smoke,e2e ")).toEqual(["e2e", "smoke"]);
    expect(parseTags(undefined)).toEqual([]);
  });
});
