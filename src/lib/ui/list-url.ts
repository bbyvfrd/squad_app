// src/lib/ui/list-url.ts
// What every filtered list does with its address: read one value per name, write only what
// is set. Pure. The filters themselves are in each list's own filters.ts.

export type PageParams = Record<string, string | string[] | undefined>;

// A page's searchParams, as the browser's useSearchParams gives them.
export const toSearchParams = (params: PageParams): URLSearchParams =>
  new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) =>
      [value ?? []].flat().map((v): [string, string] => [name, v]),
    ),
  );

// A repeated name counts as absent.
export function oneParam(params: URLSearchParams, name: string): string | undefined {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

// A list can also be seen as a map. Anything else in the address is the list.
export type ListView = "map";
export const readView = (params: URLSearchParams): ListView | undefined =>
  oneParam(params, "view") === "map" ? "map" : undefined;

export function listHref(path: string, values: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) if (value) query.set(name, value);
  return query.size ? `${path}?${query}` : path;
}
