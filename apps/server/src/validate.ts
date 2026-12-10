import type { Context } from "hono";
import type { z } from "zod";
import { HttpError } from "./http-error";

/** Parses the JSON body with a core schema; throws a 400 HttpError with a short message. */
export async function parseBody<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue && issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    throw new HttpError(400, `Invalid request: ${where}${issue?.message ?? "bad input"}`);
  }
  return result.data;
}
