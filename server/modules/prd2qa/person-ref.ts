/** How the board names a person in what it returns: `{ id, name }`. */
export type PersonRefResponse = { id: string; name: string };

export const PERSON_REF_SELECT = { personId: true, name: true } as const;

export function toPersonRef(person: {
  personId: bigint;
  name: string;
}): PersonRefResponse {
  return { id: person.personId.toString(), name: person.name };
}

export function toPersonRefOrNull(
  person: { personId: bigint; name: string } | null | undefined,
): PersonRefResponse | null {
  return person ? toPersonRef(person) : null;
}
