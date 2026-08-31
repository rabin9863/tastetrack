import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";

interface DataTableProps {
  title: string;
  description?: string;
  columns: string[];
  rows: Array<Array<string>>;
}

export function DataTable({ title, description, columns, rows }: DataTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    className="border-b border-[color:var(--border)] px-3 py-3 font-semibold text-[var(--muted-foreground)] first:pl-0 last:pr-0"
                    key={column}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={row.join("-") || rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td
                      className="border-b border-[color:var(--border)] px-3 py-3 text-[var(--foreground)] first:pl-0 last:pr-0"
                      key={`${cell}-${cellIndex}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
