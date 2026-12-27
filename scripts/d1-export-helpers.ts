export function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return String(value);
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return `'${text.replaceAll("'", "''")}'`;
}

export function insertStatement(
  table: string,
  columns: string[],
  values: unknown[],
  ignoreConflicts = false,
) {
  return `INSERT${ignoreConflicts ? " OR IGNORE" : ""} INTO ${table} (${columns.join(", ")}) VALUES (${values.map(sqlLiteral).join(", ")});`;
}

export function upsertStatement(
  table: string,
  columns: string[],
  values: unknown[],
  conflictColumn: string,
  updates: string[],
  condition: string,
) {
  const assignments = updates.map((column) => `${column} = excluded.${column}`).join(", ");
  return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.map(sqlLiteral).join(", ")}) ON CONFLICT(${conflictColumn}) DO UPDATE SET ${assignments} WHERE ${condition};`;
}
