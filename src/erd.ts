import {
  addArrow,
  addBlock,
  newProject,
  nodeEnd,
  uid,
  type Block,
  type Diagram,
  type Issue,
  type Project,
  type Side,
} from "./model";
import { freeSlot, occupied } from "./ports";

export type ErdReference = { tableId: string; columnId: string };
export type ErdColumn = {
  id: string;
  name: string;
  dataType: string;
  primary: boolean;
  nullable: boolean;
  reference?: ErdReference;
};
export const erdCardinalities = {
  one: "1 — ровно одна",
  zeroOrOne: "0..1 — не более одной",
  many: "0..∞ — любое число",
  oneOrMore: "1..∞ — хотя бы одна",
} as const;
export type ErdCardinality = keyof typeof erdCardinalities;
export const maxErdColumns = 24;
export const erdHeaderHeight = 36;
export const erdRowHeight = 22;
export const erdTableHeight = (n: Block) =>
  erdHeaderHeight + erdRowHeight * Math.max(1, n.columns?.length ?? 0) + 10;

export function newErdColumn(
  name: string,
  dataType: string,
  primary = false,
  nullable = false,
): ErdColumn {
  return { id: uid(), name, dataType, primary, nullable };
}

export function isErdCardinality(value: unknown): value is ErdCardinality {
  return typeof value === "string" && Object.hasOwn(erdCardinalities, value);
}

export function isErdColumns(value: unknown): value is ErdColumn[] {
  if (!Array.isArray(value) || value.length > maxErdColumns) return false;
  return (
    value.every(
      (c) =>
        c &&
        typeof c.id === "string" &&
        c.id.length > 0 &&
        c.id.length <= 100 &&
        typeof c.name === "string" &&
        c.name.length <= 100 &&
        typeof c.dataType === "string" &&
        c.dataType.length <= 100 &&
        typeof c.primary === "boolean" &&
        typeof c.nullable === "boolean" &&
        (c.reference === undefined ||
          (c.reference &&
            typeof c.reference.tableId === "string" &&
            typeof c.reference.columnId === "string")),
    ) && new Set(value.map((c) => c.id)).size === value.length
  );
}

export function removeErdReferences(
  d: Diagram,
  tableId: string,
  columnId?: string,
): void {
  for (const node of d.nodes) {
    for (const column of node.columns ?? []) {
      const ref = column.reference;
      if (
        ref?.tableId === tableId &&
        (columnId === undefined || ref.columnId === columnId)
      )
        delete column.reference;
    }
  }
}

export function addErdRelationship(
  p: Project,
  diagramId: string,
  from: string,
  to: string,
  name = "",
) {
  const d = p.diagrams[diagramId];
  const a = d.nodes.find((n) => n.id === from)!;
  const b = d.nodes.find((n) => n.id === to)!;
  const dx = b.x + b.w / 2 - a.x - a.w / 2;
  const dy = b.y + b.h / 2 - a.y - a.h / 2;
  let source: Side, target: Side;
  if (from === to) {
    source = "right";
    target = "top";
  } else if (Math.abs(dx) - (a.w + b.w) / 2 >= Math.abs(dy) - (a.h + b.h) / 2) {
    [source, target] = dx >= 0 ? ["right", "left"] : ["left", "right"];
  } else {
    [source, target] = dy >= 0 ? ["bottom", "top"] : ["top", "bottom"];
  }
  return addArrow(
    p,
    diagramId,
    nodeEnd(from, source, freeSlot(occupied(d, from, source))),
    nodeEnd(to, target, freeSlot(occupied(d, to, target))),
    name,
  );
}

export function validateErd(d: Diagram): Issue[] {
  const issues: Issue[] = [];
  const add = (objectId: string, text: string) =>
    issues.push({ diagramId: d.id, objectId, text });
  const names = new Set<string>();
  for (const n of d.nodes) {
    const name = n.name.trim().toLowerCase();
    if (!name) add(n.id, "У таблицы нет названия.");
    else if (names.has(name)) add(n.id, "Название таблицы повторяется.");
    names.add(name);
    const columns = n.columns ?? [];
    if (!columns.some((c) => c.primary))
      add(n.id, "У таблицы нет первичного ключа.");
    const columnNames = new Set<string>();
    for (const c of columns) {
      const key = c.name.trim().toLowerCase();
      if (!key || !c.dataType.trim())
        add(n.id, "Заполните имя и тип каждого столбца.");
      else if (columnNames.has(key)) add(n.id, "Имя столбца повторяется.");
      columnNames.add(key);
      if (c.primary && c.nullable)
        add(n.id, "Первичный ключ не может содержать NULL.");
      if (!c.reference) continue;
      const target = d.nodes
        .find((t) => t.id === c.reference?.tableId)
        ?.columns?.find((col) => col.id === c.reference?.columnId);
      if (!target)
        add(
          n.id,
          "Столбец «" + c.name + "» ссылается на отсутствующий столбец.",
        );
    }
  }
  for (const a of d.arrows) {
    if (a.source?.kind !== "node" || a.target?.kind !== "node")
      add(a.id, "Подключите оба конца связи к таблицам.");
  }
  return issues;
}

export function erdDemo() {
  const p = newProject("Библиотека", "ERD");
  const d = p.rootId;
  const reader = addBlock(p, d, "Читатели", 145, 235);
  const loan = addBlock(p, d, "Выдачи", 560, 218);
  const book = addBlock(p, d, "Экземпляры", 980, 235);
  reader.columns = [
    newErdColumn("reader_id", "INTEGER", true),
    newErdColumn("name", "VARCHAR(150)"),
    newErdColumn("email", "VARCHAR(254)", false, true),
  ];
  book.columns = [
    newErdColumn("copy_id", "INTEGER", true),
    newErdColumn("title", "VARCHAR(200)"),
    newErdColumn("isbn", "VARCHAR(17)", false, true),
  ];
  loan.columns = [
    newErdColumn("loan_id", "INTEGER", true),
    {
      ...newErdColumn("reader_id", "INTEGER"),
      reference: { tableId: reader.id, columnId: reader.columns[0].id },
    },
    {
      ...newErdColumn("copy_id", "INTEGER"),
      reference: { tableId: book.id, columnId: book.columns[0].id },
    },
    newErdColumn("issued_on", "DATE"),
    newErdColumn("returned_on", "DATE", false, true),
  ];
  addErdRelationship(p, d, reader.id, loan.id, "оформляет");
  addErdRelationship(p, d, book.id, loan.id, "выдаётся");
  return p;
}
