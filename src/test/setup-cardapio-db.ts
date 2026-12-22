import { afterAll, beforeAll, vi } from "vitest";
import { semearDemo } from "../../scripts/db/semear-demo";
import { fecharBanco } from "../server/db/cliente";

// Vitest executa as consultas reais sem a fronteira de cache do Next.js.
vi.mock("next/cache", async (importar) => ({ ...await importar<typeof import("next/cache")>(), cacheTag: vi.fn() }));

beforeAll(() => semearDemo());
afterAll(fecharBanco);
