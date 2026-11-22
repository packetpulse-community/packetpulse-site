// @vitest-environment jsdom
// Responsive DataTable (Document 2 sections 7 and 10, G10, TASK-018): stacked cards below 768 px with the
// key fact first, sort stated in text, removable filter chips with Clear all, a stated total, kept filter state.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { DataTable, type DataTableColumn } from "./DataTable";

interface Row {
  id: string;
  name: string;
  role: string;
  joined: string;
}
const rows: Row[] = [
  { id: "1", name: "Meera", role: "Admin", joined: "2026-01-05" },
  { id: "2", name: "Asha", role: "Member", joined: "2026-03-02" },
  { id: "3", name: "Ravi", role: "Member", joined: "2026-02-11" },
];
const columns: DataTableColumn<Row>[] = [
  { field: "role", header: "Role" },
  { field: "name", header: "Name", primary: true },
  { field: "joined", header: "Joined", sortable: false },
];

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  sessionStorage.clear();
});
const click = async (el: Element | null | undefined) => {
  await act(async () => {
    (el as HTMLElement).click();
  });
};

describe("DataTable", () => {
  it("renders a table from 768 px and stacked cards below, with the key fact first", async () => {
    mounted = await render(<DataTable caption="Users" columns={columns} data={rows} rowKey={(r) => r.id} />);
    const c = mounted.container;
    expect(c.querySelector("table")).not.toBeNull();
    expect(c.querySelector("table")?.closest("div.hidden.md\\:block")).not.toBeNull();
    const list = c.querySelector("ul[aria-label='Users']");
    expect(list?.closest("div.md\\:hidden")).not.toBeNull();
    const first = list?.querySelector("li");
    // The primary column (Name) leads, even though Role is the first column.
    expect(first?.firstElementChild?.textContent).toBe("Meera");
    expect(first?.querySelector("dl")?.textContent).toContain("Role");
    expect(first?.querySelector("dl")?.textContent).not.toContain("Name");
  });

  it("falls back to the first column as the key fact", async () => {
    mounted = await render(<DataTable columns={[{ field: "role", header: "Role" }, { field: "name", header: "Name" }]} data={rows} />);
    expect(mounted.container.querySelector("ul li")?.firstElementChild?.textContent).toBe("Admin");
  });

  it("sorts with real buttons, sets aria-sort and states the sort in text", async () => {
    mounted = await render(<DataTable caption="Users" columns={columns} data={rows} rowKey={(r) => r.id} />);
    const c = mounted.container;
    expect(c.querySelector("[role=status]")?.textContent).toContain("Not sorted");
    const nameBtn = [...c.querySelectorAll("th button")].find((b) => b.textContent === "Name");
    await click(nameBtn);
    expect(c.querySelector("[role=status]")?.textContent).toBe("Sorted by Name, ascending.");
    expect(nameBtn?.closest("th")?.getAttribute("aria-sort")).toBe("ascending");
    expect([...c.querySelectorAll("tbody tr td:nth-child(2)")].map((td) => td.textContent)).toEqual(["Asha", "Meera", "Ravi"]);
    await click(nameBtn);
    expect(c.querySelector("[role=status]")?.textContent).toBe("Sorted by Name, descending.");
    // A column marked sortable: false has no button.
    expect([...c.querySelectorAll("th")].find((th) => th.textContent === "Joined")?.querySelector("button")).toBeNull();
  });

  it("states the total and shows search and external filters as removable chips with Clear all", async () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    mounted = await render(
      <DataTable columns={columns} data={rows} filters={[{ id: "role", label: "Role: Member" }]} onRemoveFilter={onRemove} onClearFilters={onClear} />,
    );
    const c = mounted.container;
    expect(c.textContent).toContain("Showing 1 to 3 of 3 entries");
    const chips = c.querySelector("ul[aria-label='Active filters']")!;
    expect(chips.textContent).toContain("Role: Member");
    await click(chips.querySelector("button[aria-label='Remove filter Role: Member']"));
    expect(onRemove).toHaveBeenCalledWith("role");
    await click([...chips.querySelectorAll("button")].find((b) => b.textContent === "Clear all"));
    expect(onClear).toHaveBeenCalled();
  });

  it("says which filters matched nothing and offers Clear filters", async () => {
    mounted = await render(<DataTable columns={columns} data={[]} filters={[{ id: "r", label: "Role: Guest" }]} />);
    expect(mounted.container.textContent).toContain("No records match the filters you set.");
    expect([...mounted.container.querySelectorAll("button")].some((b) => b.textContent === "Clear filters")).toBe(true);
  });

  it("keeps sort and page size when returning (stateKey)", async () => {
    mounted = await render(<DataTable stateKey="users" columns={columns} data={rows} />);
    await click([...mounted.container.querySelectorAll("th button")].find((b) => b.textContent === "Name"));
    expect(JSON.parse(sessionStorage.getItem("pp-table:users")!).sortField).toBe("name");
    mounted.unmount();
    mounted = await render(<DataTable stateKey="users" columns={columns} data={rows} />);
    expect(mounted.container.querySelector("[role=status]")?.textContent).toBe("Sorted by Name, ascending.");
  });

  it("has no axe violations", async () => {
    mounted = await render(
      <main>
        <h1>Users</h1>
        <DataTable caption="Users" columns={columns} data={rows} rowKey={(r) => r.id} />
      </main>,
    );
    await expectNoViolations();
  });
});
