import { describe, expect, it } from 'vitest';

import { ArrayStructure } from '../../structures/ArrayStructure';
import { BinarySearchTree } from '../../structures/BinarySearchTree';
import { ALGORITHMS } from '../../structures/capabilities';
import type { AlgorithmRun } from '../run';
import { BST_PROGRAMS } from './index';
import { shapeText } from './testing';

/** As programs.test.ts checks every registered program. */
const MAX_LINE = 47;

const start = (
  id: string,
  tree: BinarySearchTree,
  inputs: Record<string, string>,
) => {
  const started = BST_PROGRAMS[id].start(tree, inputs);
  if (!started.ok) throw new Error(started.error);
  return started.run;
};

const toEnd = (run: AlgorithmRun) => {
  let step = run.next();
  while (!step.last) step = run.next();
  return step;
};

const sample = () => new BinarySearchTree([50, 30, 70, 20, 40, 60, 80]);
const text = (tree: BinarySearchTree) => shapeText(tree.snapshot());

describe('BST_PROGRAMS', () => {
  it('has a program for each tree algorithm', () => {
    expect(Object.keys(BST_PROGRAMS).sort()).toEqual(
      ALGORITHMS.bst.map((a) => a.id).sort(),
    );
  });

  it('writes code beginners can read, that fits a phone', () => {
    for (const [id, program] of Object.entries(BST_PROGRAMS)) {
      const code = program.code.join('\n');
      expect(code.match(/\b[a-zA-Z_$]\b/g), id).toBeNull();
      for (const line of program.code) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
        expect(line).not.toMatch(/\t|\s$/);
      }
      expect(program.summary.length, id).toBeLessThanOrEqual(140);
      expect(program.inputs).toMatch(/^Enter the value to \w+\.$/);
    }
  });

  it('asks for one value each', () => {
    expect(BST_PROGRAMS.search.fields).toEqual([
      { name: 'target', kind: 'value', label: 'Value to find' },
    ]);
    expect(BST_PROGRAMS.insert.fields!.map((f) => f.name)).toEqual(['value']);
    expect(BST_PROGRAMS.remove.fields!.map((f) => f.name)).toEqual(['value']);
  });

  it('refuses bad input, naming the field', () => {
    for (const [id, field] of [
      ['search', 'target'],
      ['insert', 'value'],
      ['remove', 'value'],
    ]) {
      const program = BST_PROGRAMS[id];
      expect(program.start(sample(), {})).toEqual({
        ok: false,
        error: 'Enter a value',
        field,
      });
      expect(program.start(sample(), { [field]: '4.5' })).toMatchObject({
        ok: false,
        field,
      });
      expect(program.start(sample(), { [field]: '1000' })).toMatchObject({
        ok: false,
        field,
      });
    }
  });

  it('runs only on trees', () => {
    expect(() =>
      BST_PROGRAMS.search.start(new ArrayStructure([1]), { target: '1' }),
    ).toThrow(TypeError);
  });
});

describe('tree runs', () => {
  it('search steps to the end and changes nothing', () => {
    const tree = sample();
    const run = start('search', tree, { target: ' 40 ' });
    const first = run.next();
    expect(first.calls).toEqual(['search(root=50, target=40)']);
    expect(first.lines.length).toBeGreaterThan(0);
    const last = toEnd(run);
    expect(last).toMatchObject({ last: true, lines: [], calls: [] });
    expect(last.message).toBe('Done: found 40');
    expect(run.next().message).toBe(last.message);
    expect(run.finish()).toEqual({ deleted: false });
    expect(text(tree)).toBe(text(sample()));
  });

  it('insert inserts on finish, drawing what the tree then draws', () => {
    const tree = sample();
    const run = start('insert', tree, { value: '45' });
    const last = toEnd(run);
    expect(text(tree)).toBe(text(sample()));
    expect(run.finish()).toEqual({ deleted: false });
    expect(tree.has(45)).toBe(true);
    const drawn = last.picture().scene;
    expect(drawn.nodes.map(({ id, center }) => ({ id, center }))).toEqual(
      tree.layout().nodes.map(({ id, center }) => ({ id, center })),
    );
    expect(drawn.edges).toEqual(tree.layout().edges);
  });

  it('insert changes nothing for a value already there', () => {
    const tree = sample();
    const run = start('insert', tree, { value: '60' });
    expect(toEnd(run).message).toBe('Done: 60 was already in the tree');
    expect(run.finish()).toEqual({ deleted: false });
    expect(tree.size).toBe(7);
  });

  it('remove removes on finish, every value keeping its node', () => {
    const tree = sample();
    const ids = () =>
      new Map(tree.snapshot().nodes.map((n) => [n.value, n.id]));
    const before = ids();
    const run = start('remove', tree, { value: '50' });
    const last = toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(tree.has(50)).toBe(false);
    for (const [value, id] of ids()) expect(id).toBe(before.get(value));
    expect(last.picture().scene).toEqual(tree.layout());
  });

  it('remove changes nothing for a value that is not there', () => {
    const tree = sample();
    const run = start('remove', tree, { value: '55' });
    expect(toEnd(run).message).toBe('Done: 55 is not in the tree');
    expect(run.finish()).toEqual({ deleted: false });
    expect(tree.size).toBe(7);
  });

  it('says the tree is gone once its last node is removed', () => {
    const tree = new BinarySearchTree([8]);
    const run = start('remove', tree, { value: '8' });
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: true });
    expect(tree.size).toBe(0);
  });

  it('changes nothing if finished early', () => {
    for (const id of ['insert', 'remove']) {
      const tree = sample();
      const run = start(id, tree, { value: id === 'insert' ? '45' : '50' });
      run.next();
      expect(run.finish()).toEqual({ deleted: false });
      expect(text(tree)).toBe(text(sample()));
    }
  });

  it('draws each step where the tree is now', () => {
    const tree = sample();
    const step = start('search', tree, { target: '40' }).next();
    const before = step.picture();
    tree.origin = { x: 50, y: 20 };
    const after = step.picture();
    expect(after.scene.nodes[0].center).toEqual({
      x: before.scene.nodes[0].center.x + 50,
      y: before.scene.nodes[0].center.y + 20,
    });
    expect(after.focus).toEqual({
      ...before.focus!,
      x: before.focus!.x + 50,
      y: before.focus!.y + 20,
    });
  });
});
