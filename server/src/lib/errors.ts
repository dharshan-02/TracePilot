export class Problem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
export function required<T>(value: T, name: string): NonNullable<T> {
  if (value == null) throw new Problem(404, 'NOT_FOUND', name + ' was not found.')
  return value
}
