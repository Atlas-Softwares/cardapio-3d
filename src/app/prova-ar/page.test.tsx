import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import ProvaArPage from "./page";

it("apresenta dois modelos demonstrativos com medidas e crédito", () => {
  render(<ProvaArPage />);
  const [prato, abacate] = screen.getAllByRole("article");
  expect(within(prato).getByRole("heading")).toHaveTextContent("Prato de teste de 28 cm");
  expect(within(prato).getByText(/28 × 28 × 2,5 cm/)).toBeVisible();
  expect(within(abacate).getByRole("heading")).toHaveTextContent("Abacate");
  expect(within(abacate).getByText(/10 × 6,8 × 4,4 cm/)).toBeVisible();
  expect(within(abacate).getByText(/Khronos glTF-Sample-Assets/)).toBeVisible();
  expect(screen.getAllByText("Modelo demonstrativo")).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: "Ver em 3D" })).toHaveLength(2);
});
