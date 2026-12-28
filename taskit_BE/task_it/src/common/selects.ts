/** The public fields of a user that API responses include (never the password or tokens). */
export const userSelect = { id: true, name: true, email: true } as const;
