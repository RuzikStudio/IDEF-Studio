import { test } from "node:test";
import assert from "node:assert/strict";
import { addErdRelationship, erdDemo, erdTableHeight } from "../src/erd";
import {
  arrowGeometry,
  deleteBlock,
  parseProject,
  serialize,
  validate,
} from "../src/model";

test("ERD keeps typed columns, foreign keys and both cardinalities after reopening", () => {
  const p = erdDemo();
  const d = p.diagrams[p.rootId];
  d.arrows[0].sourceCardinality = "zeroOrOne";
  d.arrows[0].targetCardinality = "oneOrMore";
  assert.deepEqual(parseProject(serialize(p)), p);
  assert.deepEqual(validate(p), []);
  assert.ok(d.nodes.every((n) => n.h >= erdTableHeight(n)));
  assert.ok(d.arrows.every((a) => !arrowGeometry(d, a).blocked));
});

test("ERD supports self relationships and removes obsolete foreign keys when a table is deleted", () => {
  const p = erdDemo();
  const d = p.diagrams[p.rootId];
  const [reader, loan] = d.nodes;
  const self = addErdRelationship(p, d.id, reader.id, reader.id);
  const geometry = arrowGeometry(d, self);
  assert.equal(geometry.blocked, undefined);
  assert.ok(geometry.points.length > 3);
  deleteBlock(p, d.id, reader.id);
  assert.equal(d.arrows.length, 1);
  assert.equal(loan.columns![1].reference, undefined);
  assert.ok(loan.columns![2].reference);
  assert.deepEqual(validate(parseProject(serialize(p))), []);
});

test("ERD rejects invalid cardinalities and malformed column records on import", () => {
  const p = erdDemo();
  const d = p.diagrams[p.rootId];
  Object.assign(d.arrows[0], { targetCardinality: "random" });
  assert.throws(() => parseProject(serialize(p)), /Некорректный проект/);
  d.arrows[0].targetCardinality = "many";
  Object.assign(d.nodes[0].columns![0], { nullable: "yes" });
  assert.throws(() => parseProject(serialize(p)), /Некорректный проект/);
});
