import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { Pager, usePage } from "@/components/ui/Pager";
import i18n from "@/i18n";

function List({ items, filter }: { items: number[]; filter: string }) {
  const page = usePage(items, filter);
  return (
    <>
      <ul>
        {page.items.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <Pager {...page.pager} />
    </>
  );
}

const shown = () => screen.queryAllByRole("listitem").map((li) => Number(li.textContent));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("Pager", () => {
  it("shows 10 at a time and no buttons for a short list", () => {
    const { rerender } = render(<List items={range(1, 25)} filter="" />);
    expect(shown()).toEqual(range(1, 10));
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(shown()).toEqual(range(21, 25));
    expect(screen.getByText("21–25 of 25")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    // items deleted on the last page: the last page that still exists
    rerender(<List items={range(1, 18)} filter="" />);
    expect(shown()).toEqual(range(11, 18));
    // a new search or filter starts again at the first page
    rerender(<List items={range(1, 18)} filter="x" />);
    expect(shown()).toEqual(range(1, 10));
    rerender(<List items={range(1, 9)} filter="x" />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
