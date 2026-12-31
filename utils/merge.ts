import isPlainObject from 'lodash/isPlainObject.js';
import mergeWith from 'lodash/mergeWith.js';

import mergeArrays from './merge-arrays.js';
import type { ArrayMergeStrategy } from './merge-arrays.js';

/** Primary array strategy and optional fallback for target arrays without plain objects. */
export type MergeArrayStrategies<Strategy extends ArrayMergeStrategy = ArrayMergeStrategy> =
  Strategy | readonly [Strategy, Strategy?];

/** The callable public contract of `merge`. */
export type Merge = typeof merge;

type RequiredKeys<Value> = {
  [Key in keyof Value]-?: object extends Pick<Value, Key> ? never : Key;
}[keyof Value];

type ActiveStrategy<Strategies> = Strategies extends readonly [infer Primary, ...infer Rest]
  ? Primary extends 'merge' | `merge:${string}`
    ? Primary | Rest[0]
    : Primary
  : Strategies;

type MergeArrayValue<Target extends readonly unknown[], Source, Strategy> = Strategy extends 'aoa'
  ? Array<Target[number] | Target | Source>
  : Target | Source;

type MergeValue<Target, Source, Strategy> = Target extends readonly unknown[]
  ? MergeArrayValue<Target, Source, ActiveStrategy<Strategy>>
  : Source extends readonly unknown[]
    ? Target | Source
    : Target extends object
      ? Source extends object
        ? MergeResult<Target, Source, Strategy>
        : Target | Source
      : Target | Source;

type ValueAt<Target, Source, Key extends PropertyKey, Strategy> = Key extends keyof Source
  ? Key extends keyof Target
    ? MergeValue<Target[Key], Source[Key], Strategy>
    : Source[Key]
  : Key extends keyof Target
    ? Target[Key]
    : never;

type MergeResult<Target, Source, Strategy> = {
  [Key in RequiredKeys<Target> | RequiredKeys<Source>]: ValueAt<Target, Source, Key, Strategy>;
} & {
  [
    Key in Exclude<keyof Target | keyof Source, RequiredKeys<Target> | RequiredKeys<Source>>
  ]?: ValueAt<Target, Source, Key, Strategy>;
};

// Empty arrays become [Source], then [[Source], Source]. Later merges only append.
type RepeatedEntry<Initial extends readonly unknown[], Source> =
  Source | (0 extends Initial['length'] ? [Source] : never);

// Later sources can group arrays introduced by earlier sources, even under nested keys.
type RepeatedSource<Target, Source> = Source extends readonly unknown[]
  ? Target extends readonly unknown[]
    ? RepeatedEntry<Target, Source>
    : Source | MergeArrayValue<Source, RepeatedEntry<Source, Source>, 'aoa'>
  : Source extends (...args: never[]) => unknown
    ? Source
    : Source extends object
      ? {
          [Key in keyof Source]: RepeatedSource<
            Key extends keyof Target ? Target[Key] : unknown,
            Source[Key]
          >;
        }
      : Source;

type MergeSources<Target, Sources extends readonly object[], Strategy> = Sources extends readonly [
  infer First extends object,
  ...infer Rest extends readonly object[],
]
  ? MergeSources<MergeResult<Target, First, Strategy>, Rest, Strategy>
  : Sources extends readonly []
    ? Target
    : MergeResult<
        Target,
        Partial<
          'aoa' extends ActiveStrategy<Strategy>
            ? RepeatedSource<Target, Sources[number]>
            : Sources[number]
        >,
        Strategy
      >;

type MutableObject = Record<PropertyKey, unknown>;

/**
 * Deeply merges one or more sources into a mutable target, from left to right.
 *
 * Array strategies run only when the existing target value is an array; otherwise Lodash's
 * `mergeWith` controls the merge. With the default primary strategy, target arrays containing
 * plain objects merge by `id`; other target arrays use the fallback. `replace` means Lodash's
 * index-based merge, not whole-array replacement. See `mergeArrays` for strategy behavior.
 *
 * Return types preserve additive properties and conservatively union conflicting values; they
 * include possible nested entries for direct or fallback `aoa` but do not model every strategy's
 * overwrite behavior. Unsupported inputs retain incidental Lodash/native-array behavior,
 * not a validation or coercion contract.
 *
 * @param object - Mutable target. The target and its nested values may be mutated.
 * @param sources - One source object or an ordered array of source objects. An empty array is a no-op.
 * @param arrayMergeStrategies - Primary strategy or `[primary, fallback]` tuple. Defaults to
 * `['merge:id', 'replace']`; an omitted fallback is `replace`. An empty tuple is unsupported.
 * @returns The same target object, with source values deeply merged into it.
 * @example
 * ```ts
 * merge({ tags: ['stable'] }, { tags: ['preview'] }, 'concat');
 * // { tags: ['stable', 'preview'] }
 * ```
 */
function merge<
  Target extends object,
  Sources extends readonly object[],
  const Strategies extends MergeArrayStrategies = MergeArrayStrategies<
    Exclude<ArrayMergeStrategy, 'aoa'>
  >,
>(
  object: Target,
  sources: Sources,
  arrayMergeStrategies?: Strategies,
): MergeSources<Target, Sources, Strategies>;
/**
 * Merges one source into the target using the same strategy and mutation rules as the source-list overload.
 * @param object - Mutable target; nested target values may also change.
 * @param sources - One source object to merge into the target.
 * @param arrayMergeStrategies - Strategy or `[primary, fallback]`; defaults to `['merge:id', 'replace']`.
 * @returns The same target object. Conflicting value types remain conservative unions.
 */
function merge<
  Target extends object,
  Source extends object,
  const Strategies extends MergeArrayStrategies = MergeArrayStrategies<
    Exclude<ArrayMergeStrategy, 'aoa'>
  >,
>(
  object: Target,
  sources: Source,
  arrayMergeStrategies?: Strategies,
): MergeResult<Target, Source, Strategies>;
// Adapted from Lando commit 9cc398d21bf35b8662a199fb9815024d24d599c1 under the MIT License.
function merge(
  object: MutableObject,
  sources: object | readonly object[],
  arrayMergeStrategies: MergeArrayStrategies = ['merge:id', 'replace'],
): MutableObject {
  const normalizedSources = Array.isArray(sources) ? sources : [sources];
  const normalizedStrategies = Array.isArray(arrayMergeStrategies)
    ? arrayMergeStrategies
    : [arrayMergeStrategies];
  const [strategy = '', requestedBy] = normalizedStrategies[0].split(':');
  const by = requestedBy || 'id';
  const fallback = normalizedStrategies[1] || 'replace';

  return mergeWith(object, ...normalizedSources, (objectValue: unknown, sourceValue: unknown) => {
    if (!Array.isArray(objectValue) || strategy === 'replace') return undefined;

    if (strategy === 'merge') {
      if (objectValue.some((element) => isPlainObject(element))) {
        return mergeArrays(objectValue, sourceValue as unknown[], `merge:${by}`);
      }

      return mergeArrays(objectValue, sourceValue as unknown[], fallback);
    }

    return mergeArrays(objectValue, sourceValue as unknown[], strategy);
  }) as MutableObject;
}

export default merge;
