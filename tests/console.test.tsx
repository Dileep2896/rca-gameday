// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Console from "../src/ui/pages/Console";
afterEach(cleanup);
it("renders an unrevealed incident and reveals scored ground truth on demand", () => {
  render(
    <MemoryRouter initialEntries={["/?seed=1001"]}>
      <Console />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: "Incident #1001" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: /Ranked suspects/ }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Ground truth")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
  expect(screen.getByText("Ground truth")).toBeInTheDocument();
});
it("resets the reveal when switching incidents", () => {
  render(
    <MemoryRouter initialEntries={["/?seed=1001"]}>
      <Console />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
  fireEvent.change(screen.getByLabelText("Select incident"), {
    target: { value: "1002" },
  });
  expect(
    screen.getByRole("heading", { name: "Incident #1002" }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Ground truth")).not.toBeInTheDocument();
});
