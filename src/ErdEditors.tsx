import { useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  erdCardinalities,
  maxErdColumns,
  newErdColumn,
  removeErdReferences,
  type ErdColumn,
  type ErdCardinality,
} from "./erd";
import type { Arrow, Block, Diagram } from "./model";

export function ErdColumns({
  table,
  diagram,
  update,
}: {
  table: Block;
  diagram: Diagram;
  update: (fn: (node: Block, d: Diagram) => void) => void;
}) {
  const [active, setActive] = useState<string>();
  const columns = table.columns ?? [];
  const edit = (id: string, fn: (column: ErdColumn) => void) =>
    update((node) => {
      const column = node.columns?.find((c) => c.id === id);
      if (column) fn(column);
    });
  const add = () => {
    let number = columns.length + 1;
    while (columns.some((c) => c.name.toLowerCase() === "column_" + number))
      number++;
    const column = newErdColumn("column_" + number, "TEXT", false, true);
    update((node) => (node.columns ??= []).push(column));
    setActive(column.id);
  };
  return (
    <section className="erd-columns" aria-label="Столбцы таблицы">
      <div className="erd-columns-heading">
        <strong>Столбцы</strong>
        <button
          className="secondary-button"
          type="button"
          onClick={add}
          disabled={columns.length >= maxErdColumns}
        >
          <Plus size={14} aria-hidden="true" /> Добавить столбец
        </button>
      </div>
      {columns.length === 0 && (
        <p className="erd-empty">В таблице пока нет столбцов.</p>
      )}
      {columns.length >= maxErdColumns && (
        <p className="erd-empty">
          Достигнут предел для одного блока: {maxErdColumns}.
        </p>
      )}
      {columns.map((c) => {
        const open = c.id === active;
        const refValue = (tableId: string, columnId: string) =>
          JSON.stringify([tableId, columnId]);
        const selected = c.reference
          ? refValue(c.reference.tableId, c.reference.columnId)
          : "";
        const dangling =
          c.reference &&
          !diagram.nodes
            .find((n) => n.id === c.reference!.tableId)
            ?.columns?.some((col) => col.id === c.reference!.columnId);
        return (
          <div className="erd-column" key={c.id}>
            <button
              className="erd-column-toggle"
              type="button"
              aria-expanded={open}
              aria-controls={"erd-column-" + c.id}
              onClick={() => setActive(open ? undefined : c.id)}
            >
              <ChevronDown size={14} aria-hidden="true" />
              <span>{c.name || "Без имени"}</span>
              {(c.primary || c.reference) && (
                <small>
                  {[c.primary && "PK", c.reference && "FK"]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              )}
            </button>
            <div
              className="erd-column-form"
              id={"erd-column-" + c.id}
              hidden={!open}
            >
              <label>
                Имя столбца
                <input
                  value={c.name}
                  maxLength={100}
                  onChange={(e) =>
                    edit(c.id, (col) => {
                      col.name = e.target.value;
                    })
                  }
                />
              </label>
              <label>
                Тип данных
                <input
                  value={c.dataType}
                  maxLength={100}
                  onChange={(e) =>
                    edit(c.id, (col) => {
                      col.dataType = e.target.value;
                    })
                  }
                />
              </label>
              <div className="erd-flags">
                <label>
                  <input
                    type="checkbox"
                    checked={c.primary}
                    onChange={(e) =>
                      edit(c.id, (col) => {
                        col.primary = e.target.checked;
                        if (col.primary) col.nullable = false;
                      })
                    }
                  />{" "}
                  Первичный ключ (PK)
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={c.nullable}
                    disabled={c.primary}
                    onChange={(e) =>
                      edit(c.id, (col) => {
                        col.nullable = e.target.checked;
                      })
                    }
                  />{" "}
                  Разрешить NULL
                </label>
              </div>
              <label>
                Внешний ключ (FK)
                <select
                  value={selected}
                  onChange={(e) =>
                    edit(c.id, (col) => {
                      if (e.target.value) {
                        const [tableId, columnId] = JSON.parse(
                          e.target.value,
                        ) as [string, string];
                        col.reference = { tableId, columnId };
                      } else delete col.reference;
                    })
                  }
                >
                  <option value="">Без ссылки</option>
                  {dangling && (
                    <option value={selected} disabled>
                      Столбец не найден
                    </option>
                  )}
                  {diagram.nodes
                    .filter((n) =>
                      n.columns?.some(
                        (col) => n.id !== table.id || col.id !== c.id,
                      ),
                    )
                    .map((n) => (
                      <optgroup
                        key={n.id}
                        label={n.name || "Таблица без имени"}
                      >
                        {n.columns
                          ?.filter(
                            (col) => n.id !== table.id || col.id !== c.id,
                          )
                          .map((col) => (
                            <option key={col.id} value={refValue(n.id, col.id)}>
                              {col.name || "Без имени"}
                              {col.primary ? " (PK)" : ""}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                </select>
              </label>
              <button
                className="danger-button"
                type="button"
                onClick={() =>
                  update((node, d) => {
                    node.columns = node.columns?.filter(
                      (col) => col.id !== c.id,
                    );
                    removeErdReferences(d, node.id, c.id);
                  })
                }
              >
                <Trash2 size={14} aria-hidden="true" /> Удалить столбец
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function ErdRelationship({
  arrow,
  diagram,
  update,
}: {
  arrow: Arrow;
  diagram: Diagram;
  update: (
    end: "sourceCardinality" | "targetCardinality",
    value: ErdCardinality,
  ) => void;
}) {
  return (
    <div className="erd-cardinalities">
      {(["source", "target"] as const).map((end) => {
        const ep = arrow[end];
        const label =
          end === "source"
            ? "Кардинальность первой таблицы"
            : "Кардинальность второй таблицы";
        const name =
          ep?.kind === "node"
            ? diagram.nodes.find((n) => n.id === ep.nodeId)?.name
            : undefined;
        const field =
          end === "source" ? "sourceCardinality" : "targetCardinality";
        return (
          <label key={end}>
            {label}
            {name && <small>{name}</small>}
            <select
              aria-label={label}
              value={arrow[field]}
              onChange={(e) => update(field, e.target.value as ErdCardinality)}
            >
              {Object.entries(erdCardinalities).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}
