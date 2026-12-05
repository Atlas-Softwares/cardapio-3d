import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import ProvaArPage from "./page";

it("apresenta dois modelos demonstrativos com medidas e crédito", () => {
  render(<ProvaArPage />);
  expect(screen.getByRole("heading", { level: 1, name: "Prova de realidade aumentada" })).toBeInTheDocument();
  const prato = screen.getByRole("article", { name: "Prato de teste de 28 cm" });
  const abacate = screen.getByRole("article", { name: "Abacate" });
  expect(within(prato).getByRole("heading", { level: 2 })).toHaveTextContent("Prato de teste de 28 cm");
  expect(within(prato).getByText(/28 × 28 × 2,5 cm/)).toBeVisible();
  expect(within(abacate).getByRole("heading", { level: 2 })).toHaveTextContent("Abacate");
  expect(within(abacate).getByText(/10 × 6,8 × 4,4 cm/)).toBeVisible();
  expect(within(abacate).getByText(/Khronos glTF-Sample-Assets/)).toBeVisible();
  // O prato é recurso de teste de escala, não alimento demonstrativo.
  expect(within(prato).getByText("Recurso de teste de escala")).toBeVisible();
  expect(within(prato).queryByText("Modelo demonstrativo")).not.toBeInTheDocument();
  expect(within(abacate).getByText("Modelo demonstrativo")).toBeVisible();
  expect(screen.getAllByRole("button", { name: "Girar em 3D" })).toHaveLength(2);
});
