import { toast } from "sonner";
export function download(name: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function csv<T extends object>(name: string, rows: T[]) {
  if (!rows.length) return toast.error("No rows to export");
  const keys = Object.keys(rows[0]) as (keyof T)[];
  const cell = (v: unknown) => {
    const text = String(v ?? "");
    return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
  };
  download(
    name + ".csv",
    new Blob(
      [
        "\ufeff",
        [keys.join(","), ...rows.map((row) => keys.map((k) => cell(row[k])).join(","))].join(
          "\r\n",
        ),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
}
export async function pdf(name: string, lines: string[]) {
  try {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text(name, 18, 24);
    doc.setFontSize(12);
    let y = 40;
    for (const line of lines) {
      for (const part of doc.splitTextToSize(line, 170)) {
        if (y > 275) {
          doc.addPage();
          y = 24;
        }
        doc.text(part, 18, y);
        y += 8;
      }
    }
    doc.save(name + ".pdf");
    return true;
  } catch {
    toast.error("Could not generate the PDF. Please try again.");
    return false;
  }
}
